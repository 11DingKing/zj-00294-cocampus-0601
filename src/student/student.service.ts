import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStudentDto, EnrollDto } from './dto/student.dto';
import {
  Role,
  CooperationStatus,
  ReviewStatus,
  CreditStatus,
} from '../common/enums';

@Injectable()
export class StudentService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.student.findMany({
      include: {
        user: {
          select: {
            id: true,
            username: true,
            realName: true,
            email: true,
            phone: true,
          },
        },
        enrollments: { include: { microMajor: true } },
      },
    });
  }

  async findOne(id: string) {
    const student = await this.prisma.student.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            realName: true,
            email: true,
            phone: true,
          },
        },
        enrollments: {
          include: {
            microMajor: { include: { enterprise: true } },
            schoolMentor: {
              include: { user: { select: { id: true, realName: true } } },
            },
            enterpriseMentor: {
              include: { user: { select: { id: true, realName: true } } },
            },
            evaluations: true,
            trainingOutcomes: {
              include: {
                project: { include: { enterprise: true } },
              },
              orderBy: [{ stage: 'asc' }, { createdAt: 'desc' }],
            },
            trainingAppraisals: {
              include: {
                project: { include: { enterprise: true, microMajor: true } },
              },
              orderBy: { issuedAt: 'desc' },
            },
          },
        },
        applications: {
          include: {
            position: { include: { enterprise: true, microMajor: true } },
          },
        },
        projectMembers: {
          include: {
            project: { include: { enterprise: true, mentor: true } },
          },
        },
        trainingOutcomes: {
          include: {
            project: { include: { enterprise: true } },
          },
          orderBy: [{ stage: 'asc' }, { createdAt: 'desc' }],
        },
        trainingAppraisals: {
          include: {
            project: { include: { enterprise: true, microMajor: true } },
          },
          orderBy: { issuedAt: 'desc' },
        },
      },
    });
    if (!student) {
      throw new NotFoundException('学生不存在');
    }
    return student;
  }

  async findByUserId(userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            realName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }
    return student;
  }

  async update(id: string, dto: UpdateStudentDto, currentUser: any) {
    const student = await this.findOne(id);
    if (currentUser.role !== Role.ADMIN && student.userId !== currentUser.id) {
      throw new ForbiddenException('无权修改他人信息');
    }
    return this.prisma.student.update({
      where: { id },
      data: dto,
      include: { user: { select: { id: true, realName: true } } },
    });
  }

  async enroll(dto: EnrollDto, currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以报名微专业');
    }

    const student = await this.findByUserId(currentUser.id);
    const microMajor = await this.prisma.microMajor.findUnique({
      where: { id: dto.microMajorId },
      include: { _count: { select: { enrollments: true } } },
    });

    if (!microMajor) {
      throw new NotFoundException('微专业不存在');
    }

    if (microMajor.cooperationStatus !== CooperationStatus.RUNNING) {
      throw new BadRequestException('该微专业当前状态不接受报名');
    }

    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_microMajorId: {
          studentId: student.id,
          microMajorId: dto.microMajorId,
        },
      },
    });
    if (existingEnrollment) {
      throw new ConflictException('您已报名该微专业');
    }

    if (microMajor._count.enrollments >= microMajor.maxStudents) {
      throw new BadRequestException('该微专业报名人数已满');
    }

    return this.prisma.enrollment.create({
      data: {
        studentId: student.id,
        microMajorId: dto.microMajorId,
      },
      include: {
        microMajor: { include: { enterprise: true } },
      },
    });
  }

  async getMyEnrollments(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.findByUserId(currentUser.id);
    return this.prisma.enrollment.findMany({
      where: { studentId: student.id },
      include: {
        microMajor: { include: { enterprise: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
  }

  async assignMentors(
    enrollmentId: string,
    schoolMentorId: string,
    enterpriseMentorId: string,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
    });
    if (!enrollment) {
      throw new NotFoundException('报名记录不存在');
    }

    return this.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: {
        schoolMentorId,
        enterpriseMentorId,
      },
      include: {
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
  }

  async getTrainingOutcomeStats(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        trainingOutcomes: true,
        trainingAppraisals: true,
      },
    });
    if (!student) {
      throw new NotFoundException('学生不存在');
    }

    const totalOutcomes = student.trainingOutcomes.length;
    const approvedOutcomes = student.trainingOutcomes.filter(
      (o) => o.reviewStatus === ReviewStatus.BOTH_APPROVED,
    ).length;
    const creditApprovedOutcomes = student.trainingOutcomes.filter(
      (o) => o.creditStatus === CreditStatus.APPROVED,
    ).length;
    const totalCredits = student.trainingOutcomes.reduce(
      (sum, o) => sum + (o.convertedCredits || 0),
      0,
    );
    const totalAppraisals = student.trainingAppraisals.length;

    const outcomesByProject = student.trainingOutcomes.reduce(
      (acc, o) => {
        if (!acc[o.projectId]) {
          acc[o.projectId] = { total: 0, approved: 0, credits: 0 };
        }
        acc[o.projectId].total++;
        if (o.reviewStatus === ReviewStatus.BOTH_APPROVED) {
          acc[o.projectId].approved++;
        }
        acc[o.projectId].credits += o.convertedCredits || 0;
        return acc;
      },
      {} as Record<
        string,
        { total: number; approved: number; credits: number }
      >,
    );

    const creditConversionRate =
      totalOutcomes > 0
        ? Math.min(
            100,
            Math.round((creditApprovedOutcomes / totalOutcomes) * 100),
          )
        : 0;

    return {
      totalOutcomes,
      approvedOutcomes,
      creditApprovedOutcomes,
      totalCredits,
      totalAppraisals,
      creditConversionRate: `${creditConversionRate}%`,
      creditConversionRateValue: creditConversionRate,
      outcomesByProject,
    };
  }

  async getMyTrainingOutcomeStats(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.findByUserId(currentUser.id);
    return this.getTrainingOutcomeStats(student.id);
  }
}
