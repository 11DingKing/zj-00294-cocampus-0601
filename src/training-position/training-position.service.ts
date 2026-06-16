import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type PrismaTx = any;
import {
  CreateTrainingPositionDto,
  UpdateTrainingPositionDto,
  ApplyPositionDto,
  ProcessApplicationDto,
  WithdrawApplicationDto,
} from './dto/training-position.dto';
import {
  Role,
  ApplicationStatus,
  PositionStatus,
  CooperationStatus,
} from '../common/enums';

@Injectable()
export class TrainingPositionService {
  constructor(private prisma: PrismaService) {}

  private async recalcFilledQuotaInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<{ filledQuota: number; status: string }> {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }
    const approvedCount = await tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });
    const newStatus =
      approvedCount >= position.totalQuota
        ? PositionStatus.FILLED
        : PositionStatus.OPEN;
    await tx.trainingPosition.update({
      where: { id: positionId },
      data: { filledQuota: approvedCount, status: newStatus },
    });
    return { filledQuota: approvedCount, status: newStatus };
  }

  private async reorderWaitlistInTx(
    tx: PrismaTx,
    positionId: string,
    vacatedOrder: number | null,
  ) {
    if (vacatedOrder === null) return;
    const waitlisted = await tx.positionApplication.findMany({
      where: {
        positionId,
        status: ApplicationStatus.WAITLISTED,
        waitlistOrder: { gt: vacatedOrder },
      },
      orderBy: { waitlistOrder: 'asc' },
    });

    for (const app of waitlisted) {
      await tx.positionApplication.update({
        where: { id: app.id },
        data: { waitlistOrder: app.waitlistOrder! - 1 },
      });
    }
  }

  private async rebuildWaitlistOrdersInTx(tx: PrismaTx, positionId: string) {
    const waitlisted = await tx.positionApplication.findMany({
      where: {
        positionId,
        status: ApplicationStatus.WAITLISTED,
      },
      orderBy: [{ waitlistOrder: 'asc' }, { applyDate: 'asc' }],
    });

    for (let i = 0; i < waitlisted.length; i++) {
      await tx.positionApplication.update({
        where: { id: waitlisted[i].id },
        data: { waitlistOrder: i + 1 },
      });
    }
  }

  private async autoPromoteFromWaitlistInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<number> {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) return 0;

    const approvedCount = await tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });

    const availableSlots = Math.max(0, position.totalQuota - approvedCount);
    if (availableSlots <= 0) return 0;

    const waitlisted = await tx.positionApplication.findMany({
      where: {
        positionId,
        status: ApplicationStatus.WAITLISTED,
      },
      orderBy: { waitlistOrder: 'asc' },
      take: availableSlots,
    });

    let promotedCount = 0;
    for (const app of waitlisted) {
      await tx.positionApplication.update({
        where: { id: app.id },
        data: {
          status: ApplicationStatus.APPROVED,
          approveDate: new Date(),
          onboardDate: new Date(),
          waitlistOrder: null,
        },
      });
      promotedCount++;
    }

    if (promotedCount > 0) {
      await this.rebuildWaitlistOrdersInTx(tx, positionId);
    }

    return promotedCount;
  }

  private async autoPromotePendingToWaitlistInTx(
    tx: PrismaTx,
    positionId: string,
  ) {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) return;

    const approvedCount = await tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });
    const waitlistCount = await tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.WAITLISTED },
    });
    const pendingApps = await tx.positionApplication.findMany({
      where: { positionId, status: ApplicationStatus.PENDING },
      orderBy: { applyDate: 'asc' },
    });

    const remainingSlots = Math.max(0, position.totalQuota - approvedCount);
    let currentWaitlistOrder = waitlistCount;

    for (let i = 0; i < pendingApps.length; i++) {
      if (i < remainingSlots) {
        continue;
      }
      if (currentWaitlistOrder >= position.waitlistQuota) {
        await tx.positionApplication.update({
          where: { id: pendingApps[i].id },
          data: {
            status: ApplicationStatus.REJECTED,
            rejectReason: '岗位名额已满，候报名额也已满',
          },
        });
      } else {
        currentWaitlistOrder++;
        await tx.positionApplication.update({
          where: { id: pendingApps[i].id },
          data: {
            status: ApplicationStatus.WAITLISTED,
            waitlistOrder: currentWaitlistOrder,
          },
        });
      }
    }
  }

  async create(dto: CreateTrainingPositionDto) {
    const enterprise = await this.prisma.enterprise.findUnique({
      where: { id: dto.enterpriseId },
    });
    if (!enterprise) {
      throw new NotFoundException('企业不存在');
    }

    const microMajor = await this.prisma.microMajor.findUnique({
      where: { id: dto.microMajorId },
    });
    if (!microMajor) {
      throw new NotFoundException('微专业不存在');
    }

    if (microMajor.cooperationStatus !== CooperationStatus.RUNNING) {
      throw new BadRequestException('只有运行中的微专业才能发布实训岗');
    }

    return this.prisma.trainingPosition.create({
      data: {
        name: dto.name,
        description: dto.description,
        requirements: dto.requirements,
        department: dto.department,
        totalQuota: dto.totalQuota,
        waitlistQuota: dto.waitlistQuota ?? 5,
        enterpriseId: dto.enterpriseId,
        microMajorId: dto.microMajorId,
        mentorId: dto.mentorId,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
      },
      include: {
        enterprise: true,
        microMajor: true,
        mentor: { include: { user: { select: { id: true, realName: true } } } },
      },
    });
  }

  async findAll() {
    return this.prisma.trainingPosition.findMany({
      include: {
        enterprise: true,
        microMajor: true,
        mentor: { include: { user: { select: { id: true, realName: true } } } },
        _count: { select: { applications: true } },
      },
    });
  }

  async findOne(id: string) {
    const position = await this.prisma.trainingPosition.findUnique({
      where: { id },
      include: {
        enterprise: true,
        microMajor: true,
        mentor: { include: { user: { select: { id: true, realName: true } } } },
        applications: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            enrollment: true,
          },
          orderBy: [
            { status: 'asc' },
            { waitlistOrder: 'asc' },
            { applyDate: 'asc' },
          ],
        },
      },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }
    return position;
  }

  async update(id: string, dto: UpdateTrainingPositionDto) {
    await this.findOne(id);

    const result = await this.prisma.$transaction(async (tx) => {
      const data: any = { ...dto };
      if (dto.startDate) data.startDate = new Date(dto.startDate);
      if (dto.endDate) data.endDate = new Date(dto.endDate);

      const updated = await tx.trainingPosition.update({
        where: { id },
        data,
        include: { enterprise: true, microMajor: true },
      });

      await this.autoPromoteFromWaitlistInTx(tx, id);
      await this.recalcFilledQuotaInTx(tx, id);
      await this.autoPromotePendingToWaitlistInTx(tx, id);

      return updated;
    });

    return result;
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.trainingPosition.delete({ where: { id } });
  }

  async apply(dto: ApplyPositionDto, currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以申请实训岗位');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { userId: currentUser.id },
      });
      if (!student) {
        throw new NotFoundException('学生信息不存在');
      }

      const position = await tx.trainingPosition.findUnique({
        where: { id: dto.positionId },
      });
      if (!position) {
        throw new NotFoundException('实训岗位不存在');
      }
      if (
        position.status !== PositionStatus.OPEN &&
        position.status !== PositionStatus.FILLED
      ) {
        throw new BadRequestException('该岗位不接受申请');
      }

      const enrollment = await tx.enrollment.findUnique({
        where: { id: dto.enrollmentId },
      });
      if (!enrollment || enrollment.studentId !== student.id) {
        throw new ForbiddenException('无效的报名记录');
      }

      if (enrollment.microMajorId !== position.microMajorId) {
        throw new BadRequestException('只能申请所在微专业的实训岗位');
      }

      const existingApplication = await tx.positionApplication.findUnique({
        where: {
          positionId_studentId: {
            positionId: dto.positionId,
            studentId: student.id,
          },
        },
      });
      if (existingApplication) {
        throw new ConflictException('您已申请过该岗位');
      }

      const currentApprovedCount = await tx.positionApplication.count({
        where: {
          positionId: dto.positionId,
          status: ApplicationStatus.APPROVED,
        },
      });

      const currentPendingCount = await tx.positionApplication.count({
        where: {
          positionId: dto.positionId,
          status: ApplicationStatus.PENDING,
        },
      });

      const currentWaitlistCount = await tx.positionApplication.count({
        where: {
          positionId: dto.positionId,
          status: ApplicationStatus.WAITLISTED,
        },
      });

      const totalReserved = currentApprovedCount + currentPendingCount;

      let applicationStatus = ApplicationStatus.PENDING;
      let waitlistOrder: number | null = null;

      if (totalReserved >= position.totalQuota) {
        if (currentWaitlistCount >= position.waitlistQuota) {
          throw new BadRequestException('该岗位正式名额和候报名额都已满');
        }
        applicationStatus = ApplicationStatus.WAITLISTED;
        waitlistOrder = currentWaitlistCount + 1;
      }

      const created = await tx.positionApplication.create({
        data: {
          positionId: dto.positionId,
          enrollmentId: dto.enrollmentId,
          studentId: student.id,
          status: applicationStatus,
          waitlistOrder,
        },
        include: {
          position: { include: { enterprise: true } },
          student: {
            include: { user: { select: { id: true, realName: true } } },
          },
        },
      });

      return created;
    });

    return result;
  }

  async processApplication(
    applicationId: string,
    dto: ProcessApplicationDto,
    currentUser: any,
  ) {
    if (
      currentUser.role !== Role.ADMIN &&
      currentUser.role !== Role.ENTERPRISE_MENTOR
    ) {
      throw new ForbiddenException('无权处理申请');
    }

    if (dto.status === ApplicationStatus.APPROVED) {
      return this.approveApplication(applicationId);
    } else if (dto.status === ApplicationStatus.REJECTED) {
      return this.rejectApplication(applicationId, dto.rejectReason);
    } else {
      throw new BadRequestException('无效的操作');
    }
  }

  private async approveApplication(applicationId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const application = await tx.positionApplication.findUnique({
        where: { id: applicationId },
        include: { position: true },
      });
      if (!application) {
        throw new NotFoundException('申请记录不存在');
      }

      const position = application.position;

      if (application.status === ApplicationStatus.WAITLISTED) {
        const prevWaitlistOrder = application.waitlistOrder;

        await tx.positionApplication.update({
          where: { id: application.id },
          data: {
            status: ApplicationStatus.APPROVED,
            approveDate: new Date(),
            onboardDate: new Date(),
            waitlistOrder: null,
          },
        });

        await this.reorderWaitlistInTx(tx, position.id, prevWaitlistOrder);
        await this.recalcFilledQuotaInTx(tx, position.id);
      } else if (application.status === ApplicationStatus.PENDING) {
        const currentApprovedCount = await tx.positionApplication.count({
          where: {
            positionId: application.positionId,
            status: ApplicationStatus.APPROVED,
          },
        });

        if (currentApprovedCount >= position.totalQuota) {
          const currentWaitlistCount = await tx.positionApplication.count({
            where: {
              positionId: application.positionId,
              status: ApplicationStatus.WAITLISTED,
            },
          });
          if (currentWaitlistCount >= position.waitlistQuota) {
            throw new BadRequestException(
              '岗位名额已满，候报名额也已满，无法批准',
            );
          }
          throw new BadRequestException(
            `岗位名额已满（${position.totalQuota}/${position.totalQuota}），无法批准。可将申请转为候补。`,
          );
        }

        await tx.positionApplication.update({
          where: { id: application.id },
          data: {
            status: ApplicationStatus.APPROVED,
            approveDate: new Date(),
            onboardDate: new Date(),
            waitlistOrder: null,
          },
        });

        await this.recalcFilledQuotaInTx(tx, position.id);
        await this.autoPromotePendingToWaitlistInTx(tx, position.id);
      } else {
        throw new BadRequestException('当前申请状态不允许批准');
      }

      const updated = await tx.positionApplication.findUnique({
        where: { id: application.id },
        include: {
          position: true,
          student: {
            include: { user: { select: { id: true, realName: true } } },
          },
        },
      });

      return updated;
    });

    return result;
  }

  private async rejectApplication(
    applicationId: string,
    rejectReason?: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const application = await tx.positionApplication.findUnique({
        where: { id: applicationId },
        include: { position: true },
      });
      if (!application) {
        throw new NotFoundException('申请记录不存在');
      }

      const prevWaitlistOrder = application.waitlistOrder;
      const positionId = application.positionId;

      await tx.positionApplication.update({
        where: { id: applicationId },
        data: {
          status: ApplicationStatus.REJECTED,
          rejectReason,
          waitlistOrder: null,
        },
      });

      if (application.status === ApplicationStatus.WAITLISTED) {
        await this.reorderWaitlistInTx(tx, positionId, prevWaitlistOrder);
      }

      await this.recalcFilledQuotaInTx(tx, positionId);

      const updated = await tx.positionApplication.findUnique({
        where: { id: applicationId },
      });

      return updated;
    });

    return result;
  }

  async withdrawApplication(
    applicationId: string,
    dto: WithdrawApplicationDto,
    currentUser: any,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const application = await tx.positionApplication.findUnique({
        where: { id: applicationId },
        include: { position: true },
      });
      if (!application) {
        throw new NotFoundException('申请记录不存在');
      }

      const student = await tx.student.findUnique({
        where: { userId: currentUser.id },
      });
      if (!student || application.studentId !== student.id) {
        throw new ForbiddenException('无权撤销他人申请');
      }

      const prevWaitlistOrder = application.waitlistOrder;
      const wasApproved = application.status === ApplicationStatus.APPROVED;
      const positionId = application.positionId;

      await tx.positionApplication.update({
        where: { id: applicationId },
        data: {
          status: ApplicationStatus.CANCELLED,
          withdrawReason: dto.withdrawReason,
          offboardDate: wasApproved ? new Date() : null,
          waitlistOrder: null,
        },
      });

      if (application.status === ApplicationStatus.WAITLISTED) {
        await this.reorderWaitlistInTx(tx, positionId, prevWaitlistOrder);
      }

      if (wasApproved) {
        await this.autoPromoteFromWaitlistInTx(tx, positionId);
      }

      await this.recalcFilledQuotaInTx(tx, positionId);
      await this.autoPromotePendingToWaitlistInTx(tx, positionId);

      const updated = await tx.positionApplication.findUnique({
        where: { id: applicationId },
      });

      return updated;
    });

    return result;
  }

  async getMyApplications(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    return this.prisma.positionApplication.findMany({
      where: { studentId: student.id },
      include: {
        position: { include: { enterprise: true, microMajor: true } },
      },
      orderBy: { applyDate: 'desc' },
    });
  }

  async getApplicationsByPosition(positionId: string) {
    await this.findOne(positionId);
    return this.prisma.positionApplication.findMany({
      where: { positionId },
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enrollment: true,
      },
      orderBy: [
        { status: 'asc' },
        { waitlistOrder: 'asc' },
        { applyDate: 'asc' },
      ],
    });
  }
}
