import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApplicationStatus,
  ProjectStatus,
  ReviewStatus,
  CreditStatus,
} from '../common/enums';

@Injectable()
export class StatisticsService {
  constructor(private prisma: PrismaService) {}

  async getEnterpriseStatistics() {
    const enterprises = await this.prisma.enterprise.findMany({
      include: {
        microMajors: true,
        projects: {
          include: {
            trainingOutcomes: true,
          },
        },
        positions: {
          include: {
            applications: true,
          },
        },
        mentors: true,
      },
    });

    return enterprises.map((enterprise) => {
      const totalPositions = enterprise.positions.length;
      const totalQuota = enterprise.positions.reduce(
        (sum, p) => sum + p.totalQuota,
        0,
      );
      const approvedApplications = enterprise.positions.reduce(
        (sum, p) =>
          sum +
          p.applications.filter((a) => a.status === ApplicationStatus.APPROVED)
            .length,
        0,
      );
      const placementRate =
        totalQuota > 0
          ? Math.min(100, Math.round((approvedApplications / totalQuota) * 100))
          : 0;

      const totalProjects = enterprise.projects.length;
      const completedProjects = enterprise.projects.filter(
        (p) => p.status === ProjectStatus.COMPLETED,
      ).length;
      const projectCompletionRate =
        totalProjects > 0
          ? Math.min(100, Math.round((completedProjects / totalProjects) * 100))
          : 0;

      const allOutcomes = enterprise.projects.flatMap(
        (p) => p.trainingOutcomes,
      );
      const totalOutcomes = allOutcomes.length;
      const approvedOutcomes = allOutcomes.filter(
        (o) => o.reviewStatus === ReviewStatus.BOTH_APPROVED,
      ).length;
      const creditApprovedOutcomes = allOutcomes.filter(
        (o) => o.creditStatus === CreditStatus.APPROVED,
      ).length;
      const creditConversionRate =
        totalOutcomes > 0
          ? Math.min(
              100,
              Math.round((creditApprovedOutcomes / totalOutcomes) * 100),
            )
          : 0;

      return {
        enterpriseId: enterprise.id,
        enterpriseName: enterprise.name,
        industry: enterprise.industry,
        microMajorCount: enterprise.microMajors.length,
        mentorCount: enterprise.mentors.length,
        totalPositions,
        totalQuota,
        approvedApplications,
        placementRate: `${placementRate}%`,
        placementRateValue: placementRate,
        totalProjects,
        completedProjects,
        projectCompletionRate: `${projectCompletionRate}%`,
        projectCompletionRateValue: projectCompletionRate,
        totalOutcomes,
        approvedOutcomes,
        creditApprovedOutcomes,
        creditConversionRate: `${creditConversionRate}%`,
        creditConversionRateValue: creditConversionRate,
      };
    });
  }

  async getEnterpriseStatisticsById(enterpriseId: string) {
    const allStats = await this.getEnterpriseStatistics();
    const stats = allStats.find((s) => s.enterpriseId === enterpriseId);
    if (!stats) {
      return null;
    }

    const enterprise = await this.prisma.enterprise.findUnique({
      where: { id: enterpriseId },
      include: {
        microMajors: {
          include: {
            _count: { select: { enrollments: true } },
          },
        },
        projects: {
          include: {
            _count: { select: { teamMembers: true } },
          },
        },
        positions: {
          include: {
            applications: {
              where: { status: ApplicationStatus.APPROVED },
              include: {
                student: { include: { user: { select: { realName: true } } } },
              },
            },
          },
        },
      },
    });

    return {
      ...stats,
      details: {
        microMajors: enterprise!.microMajors.map((mm) => ({
          id: mm.id,
          name: mm.name,
          status: mm.cooperationStatus,
          studentCount: mm._count.enrollments,
        })),
        projects: enterprise!.projects.map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          teamMemberCount: p._count.teamMembers,
        })),
        positions: enterprise!.positions.map((p) => ({
          id: p.id,
          name: p.name,
          totalQuota: p.totalQuota,
          filledQuota: p.filledQuota,
          status: p.status,
          approvedStudents: p.applications.map((a) => ({
            id: a.id,
            studentName: a.student.user.realName,
            onboardDate: a.onboardDate,
          })),
        })),
      },
    };
  }

  async getOverview() {
    const [
      enterpriseCount,
      microMajorCount,
      studentCount,
      totalPositions,
      totalQuota,
      approvedApplications,
      totalProjects,
      completedProjects,
      totalOutcomes,
      creditApprovedOutcomes,
    ] = await Promise.all([
      this.prisma.enterprise.count(),
      this.prisma.microMajor.count(),
      this.prisma.student.count(),
      this.prisma.trainingPosition.count(),
      this.prisma.trainingPosition.aggregate({ _sum: { totalQuota: true } }),
      this.prisma.positionApplication.count({
        where: { status: ApplicationStatus.APPROVED },
      }),
      this.prisma.project.count(),
      this.prisma.project.count({ where: { status: ProjectStatus.COMPLETED } }),
      this.prisma.trainingOutcome.count(),
      this.prisma.trainingOutcome.count({
        where: { creditStatus: CreditStatus.APPROVED },
      }),
    ]);

    const totalQuotaValue = totalQuota._sum.totalQuota ?? 0;
    const placementRate =
      totalQuotaValue > 0
        ? Math.min(
            100,
            Math.round((approvedApplications / totalQuotaValue) * 100),
          )
        : 0;
    const projectCompletionRate =
      totalProjects > 0
        ? Math.min(100, Math.round((completedProjects / totalProjects) * 100))
        : 0;
    const creditConversionRate =
      totalOutcomes > 0
        ? Math.min(
            100,
            Math.round((creditApprovedOutcomes / totalOutcomes) * 100),
          )
        : 0;

    return {
      enterpriseCount,
      microMajorCount,
      studentCount,
      positions: {
        total: totalPositions,
        totalQuota: totalQuotaValue,
        filled: approvedApplications,
        placementRate: `${placementRate}%`,
      },
      projects: {
        total: totalProjects,
        completed: completedProjects,
        completionRate: `${projectCompletionRate}%`,
      },
      outcomes: {
        total: totalOutcomes,
        creditApproved: creditApprovedOutcomes,
        creditConversionRate: `${creditConversionRate}%`,
      },
    };
  }

  async getMicroMajorStatistics() {
    const microMajors = await this.prisma.microMajor.findMany({
      include: {
        enterprise: true,
        _count: {
          select: { enrollments: true, projects: true, positions: true },
        },
        positions: {
          include: { applications: true },
        },
        projects: {
          include: {
            trainingOutcomes: true,
          },
        },
      },
    });

    return microMajors.map((mm) => {
      const totalQuota = mm.positions.reduce((sum, p) => sum + p.totalQuota, 0);
      const approvedApplications = mm.positions.reduce(
        (sum, p) =>
          sum +
          p.applications.filter((a) => a.status === ApplicationStatus.APPROVED)
            .length,
        0,
      );
      const placementRate =
        totalQuota > 0
          ? Math.min(100, Math.round((approvedApplications / totalQuota) * 100))
          : 0;

      const totalProjects = mm.projects.length;
      const completedProjects = mm.projects.filter(
        (p) => p.status === ProjectStatus.COMPLETED,
      ).length;
      const completionRate =
        totalProjects > 0
          ? Math.min(100, Math.round((completedProjects / totalProjects) * 100))
          : 0;

      const allOutcomes = mm.projects.flatMap((p) => p.trainingOutcomes);
      const totalOutcomes = allOutcomes.length;
      const creditApprovedOutcomes = allOutcomes.filter(
        (o) => o.creditStatus === CreditStatus.APPROVED,
      ).length;
      const creditConversionRate =
        totalOutcomes > 0
          ? Math.min(
              100,
              Math.round((creditApprovedOutcomes / totalOutcomes) * 100),
            )
          : 0;

      return {
        id: mm.id,
        name: mm.name,
        code: mm.code,
        status: mm.cooperationStatus,
        enterpriseName: mm.enterprise.name,
        studentCount: mm._count.enrollments,
        maxStudents: mm.maxStudents,
        positionCount: mm._count.positions,
        totalQuota,
        approvedApplications,
        placementRate: `${placementRate}%`,
        projectCount: mm._count.projects,
        completedProjects,
        projectCompletionRate: `${completionRate}%`,
        totalOutcomes,
        creditApprovedOutcomes,
        creditConversionRate: `${creditConversionRate}%`,
      };
    });
  }

  async getProjectStatistics(
    projectId?: string,
    enterpriseId?: string,
    microMajorId?: string,
  ) {
    const where: any = {};
    if (projectId) where.id = projectId;
    if (enterpriseId) where.enterpriseId = enterpriseId;
    if (microMajorId) where.microMajorId = microMajorId;

    const projects = await this.prisma.project.findMany({
      where,
      include: {
        enterprise: true,
        microMajor: true,
        mentor: { include: { user: { select: { realName: true } } } },
        trainingOutcomes: true,
        trainingAppraisals: true,
        _count: { select: { teamMembers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((project) => {
      const totalOutcomes = project.trainingOutcomes.length;
      const approvedOutcomes = project.trainingOutcomes.filter(
        (o) => o.reviewStatus === ReviewStatus.BOTH_APPROVED,
      ).length;
      const creditApprovedOutcomes = project.trainingOutcomes.filter(
        (o) => o.creditStatus === CreditStatus.APPROVED,
      ).length;
      const totalCredits = project.trainingOutcomes.reduce(
        (sum, o) => sum + (o.convertedCredits || 0),
        0,
      );
      const totalAppraisals = project.trainingAppraisals.length;

      const outcomesByStudent = project.trainingOutcomes.reduce(
        (acc, o) => {
          if (!acc[o.studentId]) {
            acc[o.studentId] = { total: 0, approved: 0, credits: 0 };
          }
          acc[o.studentId].total++;
          if (o.reviewStatus === ReviewStatus.BOTH_APPROVED) {
            acc[o.studentId].approved++;
          }
          acc[o.studentId].credits += o.convertedCredits || 0;
          return acc;
        },
        {} as Record<
          string,
          { total: number; approved: number; credits: number }
        >,
      );

      const approvalRate =
        totalOutcomes > 0
          ? Math.min(100, Math.round((approvedOutcomes / totalOutcomes) * 100))
          : 0;
      const creditConversionRate =
        totalOutcomes > 0
          ? Math.min(
              100,
              Math.round((creditApprovedOutcomes / totalOutcomes) * 100),
            )
          : 0;

      return {
        projectId: project.id,
        projectName: project.name,
        status: project.status,
        enterpriseName: project.enterprise.name,
        microMajorName: project.microMajor.name,
        mentorName: project.mentor?.user?.realName || '未分配',
        teamMemberCount: project._count.teamMembers,
        totalOutcomes,
        approvedOutcomes,
        creditApprovedOutcomes,
        totalCredits,
        totalAppraisals,
        approvalRate: `${approvalRate}%`,
        approvalRateValue: approvalRate,
        creditConversionRate: `${creditConversionRate}%`,
        creditConversionRateValue: creditConversionRate,
        outcomesByStudent,
        startDate: project.startDate,
        endDate: project.endDate,
        actualEndDate: project.actualEndDate,
      };
    });
  }

  async getProjectStatisticsById(projectId: string) {
    const stats = await this.getProjectStatistics(projectId);
    return stats[0] || null;
  }
}
