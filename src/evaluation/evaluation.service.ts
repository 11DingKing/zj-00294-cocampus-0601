import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEvaluationDto, UpdateEvaluationDto } from './dto/evaluation.dto';
import { Role, EvaluationType } from '../common/enums';

@Injectable()
export class EvaluationService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateEvaluationDto, currentUser: any) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
    });
    if (!enrollment) {
      throw new NotFoundException('报名记录不存在');
    }

    let mentorId: string | null = null;
    let mentorType: string | null = null;

    if (dto.type === EvaluationType.ENTERPRISE_PERFORMANCE) {
      if (
        currentUser.role !== Role.ENTERPRISE_MENTOR &&
        currentUser.role !== Role.ADMIN
      ) {
        throw new ForbiddenException('只有企业导师或管理员可以提交企业评价');
      }
      if (currentUser.role === Role.ENTERPRISE_MENTOR) {
        const mentor = await this.prisma.enterpriseMentor.findUnique({
          where: { userId: currentUser.id },
        });
        if (!mentor || mentor.id !== enrollment.enterpriseMentorId) {
          throw new ForbiddenException('只能评价自己带教的学生');
        }
        mentorId = mentor.id;
        mentorType = 'enterprise';
      }
    } else if (dto.type === EvaluationType.SCHOOL_ACADEMIC) {
      if (
        currentUser.role !== Role.SCHOOL_MENTOR &&
        currentUser.role !== Role.ADMIN
      ) {
        throw new ForbiddenException('只有校内导师或管理员可以提交学业评价');
      }
      if (currentUser.role === Role.SCHOOL_MENTOR) {
        const mentor = await this.prisma.schoolMentor.findUnique({
          where: { userId: currentUser.id },
        });
        if (!mentor || mentor.id !== enrollment.schoolMentorId) {
          throw new ForbiddenException('只能评价自己带教的学生');
        }
        mentorId = mentor.id;
        mentorType = 'school';
      }
    } else if (dto.type === EvaluationType.COMPREHENSIVE) {
      throw new BadRequestException('综合评价由系统自动生成，不能手动创建');
    }

    const existingEval = await this.prisma.evaluation.findFirst({
      where: {
        enrollmentId: dto.enrollmentId,
        type: dto.type,
        stage: dto.stage,
      },
    });
    if (existingEval) {
      throw new ConflictException('该阶段的该类型评价已存在，请使用更新接口');
    }

    const evaluation = await this.prisma.evaluation.create({
      data: {
        type: dto.type,
        stage: dto.stage,
        title: dto.title,
        content: dto.content,
        score: dto.score,
        maxScore: dto.maxScore ?? 100,
        weight: dto.weight ?? 1.0,
        enrollmentId: dto.enrollmentId,
        applicationId: dto.applicationId,
        schoolMentorId: mentorType === 'school' ? mentorId : null,
        enterpriseMentorId: mentorType === 'enterprise' ? mentorId : null,
      },
      include: {
        enrollment: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
          },
        },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });

    await this.tryGenerateComprehensiveEvaluation(dto.enrollmentId, dto.stage);

    return evaluation;
  }

  private async tryGenerateComprehensiveEvaluation(
    enrollmentId: string,
    stage: number,
  ) {
    const enterpriseEval = await this.prisma.evaluation.findFirst({
      where: {
        enrollmentId,
        stage,
        type: EvaluationType.ENTERPRISE_PERFORMANCE,
      },
    });

    const schoolEval = await this.prisma.evaluation.findFirst({
      where: {
        enrollmentId,
        stage,
        type: EvaluationType.SCHOOL_ACADEMIC,
      },
    });

    if (enterpriseEval && schoolEval) {
      const existingComprehensive = await this.prisma.evaluation.findFirst({
        where: {
          enrollmentId,
          stage,
          type: EvaluationType.COMPREHENSIVE,
        },
      });

      const enterpriseWeight = enterpriseEval.weight;
      const schoolWeight = schoolEval.weight;
      const totalWeight = enterpriseWeight + schoolWeight;

      const normalizedEnterprise =
        (enterpriseEval.score / enterpriseEval.maxScore) * 100;
      const normalizedSchool = (schoolEval.score / schoolEval.maxScore) * 100;

      const weightedScore = Math.round(
        (normalizedEnterprise * enterpriseWeight +
          normalizedSchool * schoolWeight) /
          totalWeight,
      );

      const comprehensiveData: any = {
        type: EvaluationType.COMPREHENSIVE,
        stage,
        title: `第${stage}阶段综合评定`,
        content: `企业导师评价(${normalizedEnterprise}分 * ${enterpriseWeight}权重) + 校内导师评价(${normalizedSchool}分 * ${schoolWeight}权重) = ${weightedScore}分`,
        score: weightedScore,
        maxScore: 100,
        weight: 1.0,
        enrollmentId,
        components: {
          connect: [{ id: enterpriseEval.id }, { id: schoolEval.id }],
        },
      };

      if (existingComprehensive) {
        await this.prisma.evaluation.update({
          where: { id: existingComprehensive.id },
          data: {
            ...comprehensiveData,
            components: {
              set: [{ id: enterpriseEval.id }, { id: schoolEval.id }],
            },
          },
        });
      } else {
        await this.prisma.evaluation.create({ data: comprehensiveData });
      }
    }
  }

  async findAll(enrollmentId?: string) {
    const where: any = {};
    if (enrollmentId) {
      where.enrollmentId = enrollmentId;
    }
    return this.prisma.evaluation.findMany({
      where,
      include: {
        enrollment: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            microMajor: true,
          },
        },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        components: true,
      },
      orderBy: [{ stage: 'asc' }, { type: 'asc' }],
    });
  }

  async findOne(id: string) {
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id },
      include: {
        enrollment: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            microMajor: true,
          },
        },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        components: true,
        comprehensive: true,
      },
    });
    if (!evaluation) {
      throw new NotFoundException('评价记录不存在');
    }
    return evaluation;
  }

  async update(id: string, dto: UpdateEvaluationDto, currentUser: any) {
    const evaluation = await this.findOne(id);

    if (evaluation.type === EvaluationType.COMPREHENSIVE) {
      throw new BadRequestException('综合评价由系统自动生成，不能手动修改');
    }

    if (currentUser.role !== Role.ADMIN) {
      if (evaluation.type === EvaluationType.ENTERPRISE_PERFORMANCE) {
        const mentor = await this.prisma.enterpriseMentor.findUnique({
          where: { userId: currentUser.id },
        });
        if (!mentor || mentor.id !== evaluation.enterpriseMentorId) {
          throw new ForbiddenException('只能修改自己提交的评价');
        }
      } else if (evaluation.type === EvaluationType.SCHOOL_ACADEMIC) {
        const mentor = await this.prisma.schoolMentor.findUnique({
          where: { userId: currentUser.id },
        });
        if (!mentor || mentor.id !== evaluation.schoolMentorId) {
          throw new ForbiddenException('只能修改自己提交的评价');
        }
      }
    }

    const updated = await this.prisma.evaluation.update({
      where: { id },
      data: dto,
      include: {
        enrollment: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
          },
        },
      },
    });

    await this.tryGenerateComprehensiveEvaluation(
      evaluation.enrollmentId,
      evaluation.stage,
    );

    return updated;
  }

  async remove(id: string, currentUser: any) {
    const evaluation = await this.findOne(id);

    if (evaluation.type === EvaluationType.COMPREHENSIVE) {
      throw new BadRequestException('综合评价由系统自动生成，不能手动删除');
    }

    if (currentUser.role !== Role.ADMIN) {
      if (evaluation.type === EvaluationType.ENTERPRISE_PERFORMANCE) {
        const mentor = await this.prisma.enterpriseMentor.findUnique({
          where: { userId: currentUser.id },
        });
        if (!mentor || mentor.id !== evaluation.enterpriseMentorId) {
          throw new ForbiddenException('只能删除自己提交的评价');
        }
      } else if (evaluation.type === EvaluationType.SCHOOL_ACADEMIC) {
        const mentor = await this.prisma.schoolMentor.findUnique({
          where: { userId: currentUser.id },
        });
        if (!mentor || mentor.id !== evaluation.schoolMentorId) {
          throw new ForbiddenException('只能删除自己提交的评价');
        }
      }
    }

    const comprehensive = await this.prisma.evaluation.findFirst({
      where: {
        enrollmentId: evaluation.enrollmentId,
        stage: evaluation.stage,
        type: EvaluationType.COMPREHENSIVE,
      },
    });
    if (comprehensive) {
      await this.prisma.evaluation.delete({ where: { id: comprehensive.id } });
    }

    return this.prisma.evaluation.delete({ where: { id } });
  }

  async getMyEvaluations(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    return this.prisma.evaluation.findMany({
      where: {
        enrollment: {
          studentId: student.id,
        },
      },
      include: {
        enrollment: { include: { microMajor: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        components: true,
      },
      orderBy: [{ stage: 'asc' }, { type: 'asc' }],
    });
  }

  async getEvaluationsByStudent(studentId: string) {
    return this.prisma.evaluation.findMany({
      where: {
        enrollment: {
          studentId,
        },
      },
      include: {
        enrollment: { include: { microMajor: true } },
        schoolMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enterpriseMentor: {
          include: { user: { select: { id: true, realName: true } } },
        },
        components: true,
      },
      orderBy: [{ stage: 'asc' }, { type: 'asc' }],
    });
  }
}
