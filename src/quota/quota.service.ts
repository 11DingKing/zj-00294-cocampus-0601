import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApplicationStatus, PositionStatus } from '../common/enums';

type PrismaTx = any;

export interface QuotaInfo {
  totalQuota: number;
  waitlistQuota: number;
  approvedCount: number;
  waitlistCount: number;
  pendingCount: number;
  remainingSlots: number;
  waitlistRemainingSlots: number;
  status: string;
}

@Injectable()
export class QuotaService {
  constructor(private prisma: PrismaService) {}

  async getQuotaInfo(positionId: string): Promise<QuotaInfo> {
    const position = await this.prisma.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }

    const [approvedCount, waitlistCount, pendingCount] = await Promise.all([
      this.prisma.positionApplication.count({
        where: { positionId, status: ApplicationStatus.APPROVED },
      }),
      this.prisma.positionApplication.count({
        where: { positionId, status: ApplicationStatus.WAITLISTED },
      }),
      this.prisma.positionApplication.count({
        where: { positionId, status: ApplicationStatus.PENDING },
      }),
    ]);

    return {
      totalQuota: position.totalQuota,
      waitlistQuota: position.waitlistQuota,
      approvedCount,
      waitlistCount,
      pendingCount,
      remainingSlots: Math.max(0, position.totalQuota - approvedCount),
      waitlistRemainingSlots: Math.max(
        0,
        position.waitlistQuota - waitlistCount,
      ),
      status: position.status,
    };
  }

  async getQuotaInfoInTx(tx: PrismaTx, positionId: string): Promise<QuotaInfo> {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }

    const [approvedCount, waitlistCount, pendingCount] = await Promise.all([
      tx.positionApplication.count({
        where: { positionId, status: ApplicationStatus.APPROVED },
      }),
      tx.positionApplication.count({
        where: { positionId, status: ApplicationStatus.WAITLISTED },
      }),
      tx.positionApplication.count({
        where: { positionId, status: ApplicationStatus.PENDING },
      }),
    ]);

    return {
      totalQuota: position.totalQuota,
      waitlistQuota: position.waitlistQuota,
      approvedCount,
      waitlistCount,
      pendingCount,
      remainingSlots: Math.max(0, position.totalQuota - approvedCount),
      waitlistRemainingSlots: Math.max(
        0,
        position.waitlistQuota - waitlistCount,
      ),
      status: position.status,
    };
  }

  async getApprovedCount(positionId: string): Promise<number> {
    return this.prisma.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });
  }

  async getApprovedCountInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<number> {
    return tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.APPROVED },
    });
  }

  async getWaitlistCount(positionId: string): Promise<number> {
    return this.prisma.positionApplication.count({
      where: { positionId, status: ApplicationStatus.WAITLISTED },
    });
  }

  async getWaitlistCountInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<number> {
    return tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.WAITLISTED },
    });
  }

  async getPendingCount(positionId: string): Promise<number> {
    return this.prisma.positionApplication.count({
      where: { positionId, status: ApplicationStatus.PENDING },
    });
  }

  async getPendingCountInTx(tx: PrismaTx, positionId: string): Promise<number> {
    return tx.positionApplication.count({
      where: { positionId, status: ApplicationStatus.PENDING },
    });
  }

  async hasAvailableSlot(positionId: string): Promise<boolean> {
    const info = await this.getQuotaInfo(positionId);
    return info.remainingSlots > 0;
  }

  async hasAvailableSlotInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<boolean> {
    const info = await this.getQuotaInfoInTx(tx, positionId);
    return info.remainingSlots > 0;
  }

  async hasWaitlistSlot(positionId: string): Promise<boolean> {
    const info = await this.getQuotaInfo(positionId);
    return info.waitlistRemainingSlots > 0;
  }

  async hasWaitlistSlotInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<boolean> {
    const info = await this.getQuotaInfoInTx(tx, positionId);
    return info.waitlistRemainingSlots > 0;
  }

  async recalcFilledQuotaAndStatus(
    tx: PrismaTx,
    positionId: string,
  ): Promise<{ filledQuota: number; status: string }> {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) {
      throw new NotFoundException('实训岗位不存在');
    }

    const approvedCount = await this.getApprovedCountInTx(tx, positionId);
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

  async reorderWaitlistAfterVacate(
    tx: PrismaTx,
    positionId: string,
    vacatedOrder: number | null,
  ): Promise<void> {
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

  async rebuildWaitlistOrders(tx: PrismaTx, positionId: string): Promise<void> {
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

  async getNextWaitlistOrderInTx(
    tx: PrismaTx,
    positionId: string,
  ): Promise<number> {
    const waitlistCount = await this.getWaitlistCountInTx(tx, positionId);
    return waitlistCount + 1;
  }

  async autoPromoteFromWaitlist(
    tx: PrismaTx,
    positionId: string,
  ): Promise<number> {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) return 0;

    const approvedCount = await this.getApprovedCountInTx(tx, positionId);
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
      await this.rebuildWaitlistOrders(tx, positionId);
    }

    return promotedCount;
  }

  async autoPromotePendingToWaitlist(
    tx: PrismaTx,
    positionId: string,
  ): Promise<void> {
    const position = await tx.trainingPosition.findUnique({
      where: { id: positionId },
    });
    if (!position) return;

    const approvedCount = await this.getApprovedCountInTx(tx, positionId);
    const waitlistCount = await this.getWaitlistCountInTx(tx, positionId);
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

  async syncQuotaState(tx: PrismaTx, positionId: string): Promise<void> {
    await this.recalcFilledQuotaAndStatus(tx, positionId);
    await this.autoPromoteFromWaitlist(tx, positionId);
    await this.autoPromotePendingToWaitlist(tx, positionId);
    await this.recalcFilledQuotaAndStatus(tx, positionId);
  }

  async getEnterpriseQuotaStats(enterpriseId: string): Promise<{
    totalPositions: number;
    totalQuota: number;
    approvedApplications: number;
  }> {
    const positions = await this.prisma.trainingPosition.findMany({
      where: { enterpriseId },
      include: {
        applications: {
          where: { status: ApplicationStatus.APPROVED },
        },
      },
    });

    const totalPositions = positions.length;
    const totalQuota = positions.reduce((sum, p) => sum + p.totalQuota, 0);
    const approvedApplications = positions.reduce(
      (sum, p) => sum + p.applications.length,
      0,
    );

    return { totalPositions, totalQuota, approvedApplications };
  }

  async getMicroMajorQuotaStats(microMajorId: string): Promise<{
    totalQuota: number;
    approvedApplications: number;
  }> {
    const positions = await this.prisma.trainingPosition.findMany({
      where: { microMajorId },
      include: {
        applications: {
          where: { status: ApplicationStatus.APPROVED },
        },
      },
    });

    const totalQuota = positions.reduce((sum, p) => sum + p.totalQuota, 0);
    const approvedApplications = positions.reduce(
      (sum, p) => sum + p.applications.length,
      0,
    );

    return { totalQuota, approvedApplications };
  }

  async getOverallQuotaStats(): Promise<{
    totalPositions: number;
    totalQuota: number;
    approvedApplications: number;
  }> {
    const [totalPositions, totalQuotaResult, approvedApplications] =
      await Promise.all([
        this.prisma.trainingPosition.count(),
        this.prisma.trainingPosition.aggregate({
          _sum: { totalQuota: true },
        }),
        this.prisma.positionApplication.count({
          where: { status: ApplicationStatus.APPROVED },
        }),
      ]);

    return {
      totalPositions,
      totalQuota: totalQuotaResult._sum.totalQuota ?? 0,
      approvedApplications,
    };
  }

  async getPositionsWithApprovedCountByEnterprise(
    enterpriseId: string,
  ): Promise<
    Array<{
      id: string;
      name: string;
      totalQuota: number;
      filledQuota: number;
      status: string;
      approvedApplications: Array<{
        id: string;
        student: { user: { realName: string } };
        onboardDate: Date | null;
      }>;
    }>
  > {
    const positions = await this.prisma.trainingPosition.findMany({
      where: { enterpriseId },
      include: {
        applications: {
          where: { status: ApplicationStatus.APPROVED },
          include: {
            student: { include: { user: { select: { realName: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return positions.map((p) => ({
      id: p.id,
      name: p.name,
      totalQuota: p.totalQuota,
      filledQuota: p.filledQuota,
      status: p.status,
      approvedApplications: p.applications.map((a) => ({
        id: a.id,
        student: { user: { realName: a.student.user.realName } },
        onboardDate: a.onboardDate,
      })),
    }));
  }

  async getMicroMajorsWithQuotaStats(
    microMajorIds: string[],
  ): Promise<
    Record<string, { totalQuota: number; approvedApplications: number }>
  > {
    const positions = await this.prisma.trainingPosition.findMany({
      where: { microMajorId: { in: microMajorIds } },
      include: {
        applications: {
          where: { status: ApplicationStatus.APPROVED },
        },
      },
    });

    const result: Record<
      string,
      { totalQuota: number; approvedApplications: number }
    > = {};
    for (const mmId of microMajorIds) {
      result[mmId] = { totalQuota: 0, approvedApplications: 0 };
    }

    for (const pos of positions) {
      const mmId = pos.microMajorId;
      result[mmId].totalQuota += pos.totalQuota;
      result[mmId].approvedApplications += pos.applications.length;
    }

    return result;
  }

  async getEnterprisesWithQuotaStats(enterpriseIds: string[]): Promise<
    Record<
      string,
      {
        totalPositions: number;
        totalQuota: number;
        approvedApplications: number;
      }
    >
  > {
    const positions = await this.prisma.trainingPosition.findMany({
      where: { enterpriseId: { in: enterpriseIds } },
      include: {
        applications: {
          where: { status: ApplicationStatus.APPROVED },
        },
      },
    });

    const result: Record<
      string,
      {
        totalPositions: number;
        totalQuota: number;
        approvedApplications: number;
      }
    > = {};
    for (const eId of enterpriseIds) {
      result[eId] = {
        totalPositions: 0,
        totalQuota: 0,
        approvedApplications: 0,
      };
    }

    for (const pos of positions) {
      const eId = pos.enterpriseId;
      result[eId].totalPositions++;
      result[eId].totalQuota += pos.totalQuota;
      result[eId].approvedApplications += pos.applications.length;
    }

    return result;
  }
}
