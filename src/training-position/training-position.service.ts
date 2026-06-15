import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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

  private async recalcFilledQuota(
    positionId: string,
  ): Promise<{ filledQuota: number; status: string }> {
    const position = await this.prisma.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }
    const approvedCount = await this.prisma.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });
    const newStatus =
      approvedCount >= position.totalQuota
        ? PositionStatus.FILLED
        : PositionStatus.OPEN;
    await this.prisma.trainingPosition.update({
      where: { id: positionId },
      data: { filledQuota: approvedCount, status: newStatus },
    });
    return { filledQuota: approvedCount, status: newStatus };
  }

  private async reorderWaitlist(
    positionId: string,
    vacatedOrder: number | null,
  ) {
    if (vacatedOrder === null) return;
    const waitlisted = await this.prisma.positionApplication.findMany({
      where: {
        positionId,
        status: ApplicationStatus.WAITLISTED,
        waitlistOrder: { gt: vacatedOrder },
      },
      orderBy: { waitlistOrder: 'asc' },
    });

    for (const app of waitlisted) {
      await this.prisma.positionApplication.update({
        where: { id: app.id },
        data: { waitlistOrder: app.waitlistOrder! - 1 },
      });
    }
  }

  private async autoPromotePendingToWaitlist(positionId: string) {
    const position = await this.prisma.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) return;

    const approvedCount = await this.prisma.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });
    const pendingApps = await this.prisma.positionApplication.findMany({
      where: { positionId, status: ApplicationStatus.PENDING },
      orderBy: { applyDate: 'asc' },
    });

    const remainingSlots = Math.max(0, position.totalQuota - approvedCount);
    const waitlistCount = await this.prisma.positionApplication.count({
      where: { positionId, status: ApplicationStatus.WAITLISTED },
    });

    let currentWaitlistOrder = waitlistCount;

    for (let i = 0; i < pendingApps.length; i++) {
      if (i < remainingSlots) {
        continue;
      }
      if (currentWaitlistOrder >= position.waitlistQuota) {
        await this.prisma.positionApplication.update({
          where: { id: pendingApps[i].id },
          data: {
            status: ApplicationStatus.REJECTED,
            rejectReason: '岗位名额已满，候报名额也已满',
          },
        });
      } else {
        currentWaitlistOrder++;
        await this.prisma.positionApplication.update({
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
    const data: any = { ...dto };
    if (dto.startDate) data.startDate = new Date(dto.startDate);
    if (dto.endDate) data.endDate = new Date(dto.endDate);

    const updated = await this.prisma.trainingPosition.update({
      where: { id },
      data,
      include: { enterprise: true, microMajor: true },
    });

    await this.recalcFilledQuota(id);
    await this.autoPromotePendingToWaitlist(id);

    return updated;
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.trainingPosition.delete({ where: { id } });
  }

  async apply(dto: ApplyPositionDto, currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以申请实训岗位');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    const position = await this.findOne(dto.positionId);
    if (
      position.status !== PositionStatus.OPEN &&
      position.status !== PositionStatus.FILLED
    ) {
      throw new BadRequestException('该岗位不接受申请');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
    });
    if (!enrollment || enrollment.studentId !== student.id) {
      throw new ForbiddenException('无效的报名记录');
    }

    if (enrollment.microMajorId !== position.microMajorId) {
      throw new BadRequestException('只能申请所在微专业的实训岗位');
    }

    const existingApplication =
      await this.prisma.positionApplication.findUnique({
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

    const currentApprovedCount = await this.prisma.positionApplication.count({
      where: {
        positionId: dto.positionId,
        status: ApplicationStatus.APPROVED,
      },
    });

    const currentPendingCount = await this.prisma.positionApplication.count({
      where: {
        positionId: dto.positionId,
        status: ApplicationStatus.PENDING,
      },
    });

    const currentWaitlistCount = await this.prisma.positionApplication.count({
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

    return this.prisma.positionApplication.create({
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

    const application = await this.prisma.positionApplication.findUnique({
      where: { id: applicationId },
      include: { position: true },
    });
    if (!application) {
      throw new NotFoundException('申请记录不存在');
    }

    if (dto.status === ApplicationStatus.APPROVED) {
      return this.approveApplication(application);
    } else if (dto.status === ApplicationStatus.REJECTED) {
      return this.rejectApplication(application, dto.rejectReason);
    } else {
      throw new BadRequestException('无效的操作');
    }
  }

  private async approveApplication(application: any) {
    const position = await this.prisma.trainingPosition.findUnique({
      where: { id: application.positionId },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }

    const currentApprovedCount = await this.prisma.positionApplication.count({
      where: {
        positionId: application.positionId,
        status: ApplicationStatus.APPROVED,
      },
    });

    if (application.status === ApplicationStatus.WAITLISTED) {
      await this.reorderWaitlist(
        application.positionId,
        application.waitlistOrder,
      );

      await this.prisma.positionApplication.update({
        where: { id: application.id },
        data: {
          status: ApplicationStatus.APPROVED,
          approveDate: new Date(),
          onboardDate: new Date(),
          waitlistOrder: null,
        },
      });

      await this.recalcFilledQuota(application.positionId);
    } else if (application.status === ApplicationStatus.PENDING) {
      if (currentApprovedCount >= position.totalQuota) {
        const currentWaitlistCount =
          await this.prisma.positionApplication.count({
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

      await this.prisma.positionApplication.update({
        where: { id: application.id },
        data: {
          status: ApplicationStatus.APPROVED,
          approveDate: new Date(),
          onboardDate: new Date(),
          waitlistOrder: null,
        },
      });

      await this.recalcFilledQuota(application.positionId);
      await this.autoPromotePendingToWaitlist(application.positionId);
    } else {
      throw new BadRequestException('当前申请状态不允许批准');
    }

    return this.prisma.positionApplication.findUnique({
      where: { id: application.id },
      include: {
        position: true,
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
  }

  private async rejectApplication(application: any, rejectReason?: string) {
    const prevWaitlistOrder = application.waitlistOrder;

    await this.prisma.positionApplication.update({
      where: { id: application.id },
      data: {
        status: ApplicationStatus.REJECTED,
        rejectReason,
        waitlistOrder: null,
      },
    });

    if (application.status === ApplicationStatus.WAITLISTED) {
      await this.reorderWaitlist(application.positionId, prevWaitlistOrder);
    }

    await this.recalcFilledQuota(application.positionId);

    return this.prisma.positionApplication.findUnique({
      where: { id: application.id },
    });
  }

  async withdrawApplication(
    applicationId: string,
    dto: WithdrawApplicationDto,
    currentUser: any,
  ) {
    const application = await this.prisma.positionApplication.findUnique({
      where: { id: applicationId },
      include: { position: true },
    });
    if (!application) {
      throw new NotFoundException('申请记录不存在');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student || application.studentId !== student.id) {
      throw new ForbiddenException('无权撤销他人申请');
    }

    const prevWaitlistOrder = application.waitlistOrder;
    const wasApproved = application.status === ApplicationStatus.APPROVED;
    const positionId = application.positionId;

    await this.prisma.positionApplication.update({
      where: { id: applicationId },
      data: {
        status: ApplicationStatus.CANCELLED,
        withdrawReason: dto.withdrawReason,
        offboardDate: wasApproved ? new Date() : null,
        waitlistOrder: null,
      },
    });

    if (application.status === ApplicationStatus.WAITLISTED) {
      await this.reorderWaitlist(positionId, prevWaitlistOrder);
    }

    await this.recalcFilledQuota(positionId);

    if (wasApproved) {
      const firstWaitlist = await this.prisma.positionApplication.findFirst({
        where: {
          positionId,
          status: ApplicationStatus.WAITLISTED,
        },
        orderBy: { waitlistOrder: 'asc' },
      });
      if (firstWaitlist) {
        await this.approveApplication(firstWaitlist);
      }
    }

    await this.autoPromotePendingToWaitlist(positionId);

    return this.prisma.positionApplication.findUnique({
      where: { id: applicationId },
    });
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
