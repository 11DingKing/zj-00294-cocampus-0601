import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateTrainingOutcomeDto,
  UpdateTrainingOutcomeDto,
  ReviewOutcomeDto,
} from './dto/training-outcome.dto';
import {
  Role,
  ReviewStatus,
  CreditStatus,
  scoreToGrade,
  GRADE_CREDIT_MAP,
  FinalGrade,
} from '../common/enums';

@Injectable()
export class TrainingOutcomeService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateTrainingOutcomeDto, currentUser: any) {
    if (currentUser.role !== Role.STUDENT && currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('只有学生或管理员可以提交实训成果');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
      include: { student: true },
    });
    if (!enrollment) {
      throw new NotFoundException('报名记录不存在');
    }

    if (currentUser.role === Role.STUDENT) {
      const student = await this.prisma.student.findUnique({
        where: { userId: currentUser.id },
      });
      if (!student || student.id !== enrollment.studentId) {
        throw new ForbiddenException('只能提交自己的实训成果');
      }
    }

    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
    });
    if (!project) {
      throw new NotFoundException('项目不存在');
    }

    const teamMember = await this.prisma.projectTeamMember.findFirst({
      where: {
        projectId: dto.projectId,
        studentId: enrollment.studentId,
        leaveDate: null,
      },
    });
    if (!teamMember) {
      throw new BadRequestException('只有项目成员才能提交成果');
    }

    return this.prisma.trainingOutcome.create({
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        attachmentUrl: dto.attachmentUrl,
        stage: dto.stage,
        projectId: dto.projectId,
        enrollmentId: dto.enrollmentId,
        studentId: enrollment.studentId,
        schoolMentorId: enrollment.schoolMentorId,
        enterpriseMentorId: enrollment.enterpriseMentorId,
      },
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        project: { include: { enterprise: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
  }

  async findAll(projectId?: string, studentId?: string, reviewStatus?: string) {
    const where: any = {};
    if (projectId) where.projectId = projectId;
    if (studentId) where.studentId = studentId;
    if (reviewStatus) where.reviewStatus = reviewStatus;

    return this.prisma.trainingOutcome.findMany({
      where,
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        project: { include: { enterprise: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
      orderBy: [{ stage: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string) {
    const outcome = await this.prisma.trainingOutcome.findUnique({
      where: { id },
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        project: { include: { enterprise: true, microMajor: true } },
        enrollment: { include: { microMajor: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
    if (!outcome) {
      throw new NotFoundException('实训成果不存在');
    }
    return outcome;
  }

  async update(id: string, dto: UpdateTrainingOutcomeDto, currentUser: any) {
    const outcome = await this.findOne(id);

    if (outcome.reviewStatus !== ReviewStatus.SUBMITTED) {
      throw new BadRequestException('只有未验收的成果才能修改');
    }

    if (currentUser.role !== Role.ADMIN) {
      const student = await this.prisma.student.findUnique({
        where: { userId: currentUser.id },
      });
      if (!student || student.id !== outcome.studentId) {
        throw new ForbiddenException('只能修改自己提交的成果');
      }
    }

    return this.prisma.trainingOutcome.update({
      where: { id },
      data: dto,
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        project: true,
      },
    });
  }

  async remove(id: string, currentUser: any) {
    const outcome = await this.findOne(id);

    if (outcome.reviewStatus !== ReviewStatus.SUBMITTED) {
      throw new BadRequestException('只有未验收的成果才能删除');
    }

    if (currentUser.role !== Role.ADMIN) {
      const student = await this.prisma.student.findUnique({
        where: { userId: currentUser.id },
      });
      if (!student || student.id !== outcome.studentId) {
        throw new ForbiddenException('只能删除自己提交的成果');
      }
    }

    return this.prisma.trainingOutcome.delete({ where: { id } });
  }

  async reviewBySchoolMentor(
    id: string,
    dto: ReviewOutcomeDto,
    currentUser: any,
  ) {
    const outcome = await this.prisma.trainingOutcome.findUnique({
      where: { id },
    });
    if (!outcome) {
      throw new NotFoundException('实训成果不存在');
    }

    if (
      outcome.reviewStatus === ReviewStatus.BOTH_APPROVED ||
      outcome.reviewStatus === ReviewStatus.REJECTED
    ) {
      throw new BadRequestException('该成果已完成验收，无法再次评审');
    }

    let schoolMentorId: string | null = null;
    if (currentUser.role === Role.SCHOOL_MENTOR) {
      const mentor = await this.prisma.schoolMentor.findUnique({
        where: { userId: currentUser.id },
      });
      if (!mentor) {
        throw new NotFoundException('校内导师信息不存在');
      }
      if (outcome.schoolMentorId && mentor.id !== outcome.schoolMentorId) {
        throw new ForbiddenException('只能验收自己带教学生的成果');
      }
      schoolMentorId = mentor.id;
    } else if (currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('只有校内导师或管理员可以验收');
    }

    const grade = dto.grade || scoreToGrade(dto.score);

    await this.prisma.trainingOutcome.update({
      where: { id },
      data: {
        schoolMentorId: schoolMentorId || outcome.schoolMentorId,
        schoolMentorScore: dto.score,
        schoolMentorGrade: grade,
        schoolMentorComment: dto.comment,
        schoolMentorReviewedAt: new Date(),
      },
    });

    await this.tryCompleteReview(id);

    return this.findOne(id);
  }

  async reviewByEnterpriseMentor(
    id: string,
    dto: ReviewOutcomeDto,
    currentUser: any,
  ) {
    const outcome = await this.prisma.trainingOutcome.findUnique({
      where: { id },
    });
    if (!outcome) {
      throw new NotFoundException('实训成果不存在');
    }

    if (
      outcome.reviewStatus === ReviewStatus.BOTH_APPROVED ||
      outcome.reviewStatus === ReviewStatus.REJECTED
    ) {
      throw new BadRequestException('该成果已完成验收，无法再次评审');
    }

    let enterpriseMentorId: string | null = null;
    if (currentUser.role === Role.ENTERPRISE_MENTOR) {
      const mentor = await this.prisma.enterpriseMentor.findUnique({
        where: { userId: currentUser.id },
      });
      if (!mentor) {
        throw new NotFoundException('企业导师信息不存在');
      }
      if (
        outcome.enterpriseMentorId &&
        mentor.id !== outcome.enterpriseMentorId
      ) {
        throw new ForbiddenException('只能验收自己带教学生的成果');
      }
      enterpriseMentorId = mentor.id;
    } else if (currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('只有企业导师或管理员可以验收');
    }

    const grade = dto.grade || scoreToGrade(dto.score);

    await this.prisma.trainingOutcome.update({
      where: { id },
      data: {
        enterpriseMentorId: enterpriseMentorId || outcome.enterpriseMentorId,
        enterpriseMentorScore: dto.score,
        enterpriseMentorGrade: grade,
        enterpriseMentorComment: dto.comment,
        enterpriseMentorReviewedAt: new Date(),
      },
    });

    await this.tryCompleteReview(id);

    return this.findOne(id);
  }

  private async tryCompleteReview(outcomeId: string) {
    const outcome = await this.prisma.trainingOutcome.findUnique({
      where: { id: outcomeId },
    });
    if (!outcome) return;

    const schoolReviewed =
      outcome.schoolMentorScore !== null && outcome.schoolMentorGrade !== null;
    const enterpriseReviewed =
      outcome.enterpriseMentorScore !== null &&
      outcome.enterpriseMentorGrade !== null;

    if (!schoolReviewed || !enterpriseReviewed) {
      if (schoolReviewed && !enterpriseReviewed) {
        await this.prisma.trainingOutcome.update({
          where: { id: outcomeId },
          data: { reviewStatus: ReviewStatus.SCHOOL_APPROVED },
        });
      } else if (!schoolReviewed && enterpriseReviewed) {
        await this.prisma.trainingOutcome.update({
          where: { id: outcomeId },
          data: { reviewStatus: ReviewStatus.ENTERPRISE_APPROVED },
        });
      }
      return;
    }

    const bothApproved =
      outcome.schoolMentorGrade !== FinalGrade.D &&
      outcome.enterpriseMentorGrade !== FinalGrade.D;

    if (!bothApproved) {
      await this.prisma.trainingOutcome.update({
        where: { id: outcomeId },
        data: {
          reviewStatus: ReviewStatus.REJECTED,
          finalGrade: FinalGrade.D,
          convertedCredits: 0,
          creditStatus: CreditStatus.REJECTED,
        },
      });
      return;
    }

    const avgScore = Math.round(
      (outcome.schoolMentorScore! + outcome.enterpriseMentorScore!) / 2,
    );
    const finalGrade = scoreToGrade(avgScore);
    const convertedCredits = GRADE_CREDIT_MAP[finalGrade];

    await this.prisma.trainingOutcome.update({
      where: { id: outcomeId },
      data: {
        reviewStatus: ReviewStatus.BOTH_APPROVED,
        finalGrade,
        convertedCredits,
        creditStatus:
          convertedCredits > 0 ? CreditStatus.APPROVED : CreditStatus.REJECTED,
      },
    });
  }

  async getMyOutcomes(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    return this.prisma.trainingOutcome.findMany({
      where: { studentId: student.id },
      include: {
        project: { include: { enterprise: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
      orderBy: [{ stage: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getOutcomesByProject(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('项目不存在');
    }

    return this.prisma.trainingOutcome.findMany({
      where: { projectId },
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
      orderBy: [{ stage: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async generateAppraisal(projectId: string, currentUser: any) {
    if (
      currentUser.role !== Role.ADMIN &&
      currentUser.role !== Role.ENTERPRISE_MENTOR &&
      currentUser.role !== Role.SCHOOL_MENTOR
    ) {
      throw new ForbiddenException('只有导师或管理员可以生成实训鉴定');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        enterprise: true,
        microMajor: true,
        teamMembers: {
          where: { leaveDate: null },
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            enrollment: {
              include: {
                schoolMentor: {
                  include: { user: { select: { id: true, realName: true } } },
                },
                enterpriseMentor: {
                  include: { user: { select: { id: true, realName: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (!project) {
      throw new NotFoundException('项目不存在');
    }

    const outcomes = await this.prisma.trainingOutcome.findMany({
      where: { projectId },
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });

    const appraisals: Awaited<ReturnType<typeof this.getOneAppraisal>>[] = [];

    for (const member of project.teamMembers) {
      const studentOutcomes = outcomes.filter(
        (o) => o.studentId === member.studentId,
      );
      const approvedOutcomes = studentOutcomes.filter(
        (o) => o.reviewStatus === ReviewStatus.BOTH_APPROVED,
      );
      const totalCredits = approvedOutcomes.reduce(
        (sum, o) => sum + (o.convertedCredits || 0),
        0,
      );

      const outcomeListItems = studentOutcomes.map((o) => ({
        title: o.title,
        type: o.type,
        stage: o.stage,
        finalGrade: o.finalGrade,
        reviewStatus: o.reviewStatus,
        convertedCredits: o.convertedCredits,
      }));

      const contribution = `参与项目「${project.name}」，提交${studentOutcomes.length}项阶段成果，验收通过${approvedOutcomes.length}项，折算实训学分${totalCredits}分`;

      const content = [
        `校企联合实训鉴定`,
        ``,
        `项目名称：${project.name}`,
        `合作企业：${project.enterprise.name}`,
        `所属微专业：${project.microMajor.name}`,
        `学生姓名：${member.student.user.realName}`,
        `学号：${member.student.studentNo}`,
        `项目岗位：${member.role}`,
        ``,
        `一、成果产出情况`,
        ...studentOutcomes.map(
          (o, i) =>
            `  ${i + 1}. ${o.title}（${o.type}）- 第${o.stage}阶段 - 评级：${o.finalGrade || '待定'} - 学分：${o.convertedCredits ?? '待定'}`,
        ),
        ``,
        `二、学分认定`,
        `  验收通过成果数：${approvedOutcomes.length} / ${studentOutcomes.length}`,
        `  折算实训学分合计：${totalCredits} 学分`,
        ``,
        `三、岗位贡献评价`,
        `  ${contribution}`,
        ``,
        `校内导师：${member.enrollment.schoolMentor?.user?.realName || '未分配'}`,
        `企业导师：${member.enrollment.enterpriseMentor?.user?.realName || '未分配'}`,
      ].join('\n');

      const existing = await this.prisma.trainingAppraisal.findUnique({
        where: {
          projectId_studentId: {
            projectId,
            studentId: member.studentId,
          },
        },
      });

      const appraisalData: {
        projectId: string;
        studentId: string;
        enrollmentId: string;
        schoolMentorId: string | null;
        enterpriseMentorId: string | null;
        totalOutcomes: number;
        approvedOutcomes: number;
        totalCredits: number;
        contribution: string;
        outcomeList: string;
        content: string;
        issuedAt: Date;
      } = {
        projectId,
        studentId: member.studentId,
        enrollmentId: member.enrollmentId,
        schoolMentorId: member.enrollment.schoolMentorId,
        enterpriseMentorId: member.enrollment.enterpriseMentorId,
        totalOutcomes: studentOutcomes.length,
        approvedOutcomes: approvedOutcomes.length,
        totalCredits,
        contribution,
        outcomeList: JSON.stringify(outcomeListItems),
        content,
        issuedAt: new Date(),
      };

      let appraisalId: string;
      if (existing) {
        const updated = await this.prisma.trainingAppraisal.update({
          where: { id: existing.id },
          data: appraisalData,
        });
        appraisalId = updated.id;
      } else {
        const created = await this.prisma.trainingAppraisal.create({
          data: appraisalData,
        });
        appraisalId = created.id;
      }
      const fullAppraisal = await this.getOneAppraisal(appraisalId);
      appraisals.push(fullAppraisal);
    }

    return appraisals;
  }

  async getAppraisals(projectId?: string, studentId?: string) {
    const where: any = {};
    if (projectId) where.projectId = projectId;
    if (studentId) where.studentId = studentId;

    return this.prisma.trainingAppraisal.findMany({
      where,
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        project: { include: { enterprise: true, microMajor: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  async getOneAppraisal(id: string) {
    const appraisal = await this.prisma.trainingAppraisal.findUnique({
      where: { id },
      include: {
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
        project: { include: { enterprise: true, microMajor: true } },
        enrollment: { include: { microMajor: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
    if (!appraisal) {
      throw new NotFoundException('实训鉴定不存在');
    }
    return appraisal;
  }

  async getMyAppraisal(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    return this.prisma.trainingAppraisal.findMany({
      where: { studentId: student.id },
      include: {
        project: { include: { enterprise: true, microMajor: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }
}
