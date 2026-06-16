import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QuotaService } from '../quota/quota.service';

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
  constructor(
    private prisma: PrismaService,
    private quotaService: QuotaService,
  ) {}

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

      await this.quotaService.syncQuotaState(tx, id);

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

      const quotaInfo = await this.quotaService.getQuotaInfoInTx(
        tx,
        dto.positionId,
      );

      const totalReserved = quotaInfo.approvedCount + quotaInfo.pendingCount;

      let applicationStatus = ApplicationStatus.PENDING;
      let waitlistOrder: number | null = null;

      if (totalReserved >= position.totalQuota) {
        if (quotaInfo.waitlistCount >= position.waitlistQuota) {
          throw new BadRequestException('该岗位正式名额和候报名额都已满');
        }
        applicationStatus = ApplicationStatus.WAITLISTED;
        waitlistOrder = quotaInfo.waitlistCount + 1;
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

        await this.quotaService.reorderWaitlistAfterVacate(
          tx,
          position.id,
          prevWaitlistOrder,
        );
        await this.quotaService.recalcFilledQuotaAndStatus(tx, position.id);
      } else if (application.status === ApplicationStatus.PENDING) {
        const approvedCount = await this.quotaService.getApprovedCountInTx(
          tx,
          application.positionId,
        );

        if (approvedCount >= position.totalQuota) {
          const waitlistCount = await this.quotaService.getWaitlistCountInTx(
            tx,
            application.positionId,
          );
          if (waitlistCount >= position.waitlistQuota) {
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

        await this.quotaService.recalcFilledQuotaAndStatus(tx, position.id);
        await this.quotaService.autoPromotePendingToWaitlist(tx, position.id);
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
        await this.quotaService.reorderWaitlistAfterVacate(
          tx,
          positionId,
          prevWaitlistOrder,
        );
      }

      await this.quotaService.recalcFilledQuotaAndStatus(tx, positionId);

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
        await this.quotaService.reorderWaitlistAfterVacate(
          tx,
          positionId,
          prevWaitlistOrder,
        );
      }

      if (wasApproved) {
        await this.quotaService.autoPromoteFromWaitlist(tx, positionId);
      }

      await this.quotaService.recalcFilledQuotaAndStatus(tx, positionId);
      await this.quotaService.autoPromotePendingToWaitlist(tx, positionId);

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
