import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMicroMajorDto,
  UpdateMicroMajorDto,
} from './dto/micro-major.dto';
import {
  CooperationStatus,
  ProjectStatus,
  Role,
  ReviewStatus,
} from '../common/enums';
import { TrainingOutcomeService } from '../training-outcome/training-outcome.service';

const STATUS_TRANSITIONS: Record<CooperationStatus, CooperationStatus[]> = {
  [CooperationStatus.NEGOTIATING]: [CooperationStatus.SIGNED],
  [CooperationStatus.SIGNED]: [
    CooperationStatus.RUNNING,
    CooperationStatus.NEGOTIATING,
  ],
  [CooperationStatus.RUNNING]: [
    CooperationStatus.COMPLETED,
    CooperationStatus.SIGNED,
  ],
  [CooperationStatus.COMPLETED]: [],
};

@Injectable()
export class MicroMajorService {
  constructor(
    private prisma: PrismaService,
    private trainingOutcomeService: TrainingOutcomeService,
  ) {}

  async create(dto: CreateMicroMajorDto) {
    const enterprise = await this.prisma.enterprise.findUnique({
      where: { id: dto.enterpriseId },
    });
    if (!enterprise) {
      throw new NotFoundException('合作企业不存在');
    }

    return this.prisma.microMajor.create({
      data: {
        name: dto.name,
        code: dto.code,
        description: dto.description,
        duration: dto.duration,
        credit: dto.credit,
        maxStudents: dto.maxStudents,
        enterpriseId: dto.enterpriseId,
        signDate: dto.signDate ? new Date(dto.signDate) : null,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
      },
      include: {
        enterprise: true,
        schoolMentors: true,
        enrollments: true,
        projects: true,
        positions: true,
      },
    });
  }

  async findAll() {
    return this.prisma.microMajor.findMany({
      include: {
        enterprise: true,
        schoolMentors: {
          include: { user: { select: { id: true, realName: true } } },
        },
        _count: {
          select: { enrollments: true, projects: true, positions: true },
        },
      },
    });
  }

  async findOne(id: string) {
    const microMajor = await this.prisma.microMajor.findUnique({
      where: { id },
      include: {
        enterprise: true,
        schoolMentors: {
          include: { user: { select: { id: true, realName: true } } },
        },
        enrollments: {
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
        },
        projects: {
          include: {
            mentor: {
              include: { user: { select: { id: true, realName: true } } },
            },
          },
        },
        positions: {
          include: {
            mentor: {
              include: { user: { select: { id: true, realName: true } } },
            },
          },
        },
      },
    });
    if (!microMajor) {
      throw new NotFoundException('微专业不存在');
    }
    return microMajor;
  }

  async update(id: string, dto: UpdateMicroMajorDto) {
    await this.findOne(id);
    const data: any = { ...dto };
    if (dto.signDate) data.signDate = new Date(dto.signDate);
    if (dto.startDate) data.startDate = new Date(dto.startDate);
    if (dto.endDate) data.endDate = new Date(dto.endDate);

    return this.prisma.microMajor.update({
      where: { id },
      data,
      include: { enterprise: true },
    });
  }

  async transitionStatus(id: string, targetStatus: CooperationStatus) {
    const microMajor = await this.findOne(id);
    const currentStatus = microMajor.cooperationStatus as CooperationStatus;

    const allowedTransitions = STATUS_TRANSITIONS[currentStatus];
    if (!allowedTransitions.includes(targetStatus)) {
      throw new BadRequestException(
        `无法从 ${currentStatus} 流转到 ${targetStatus}，允许的流转: ${allowedTransitions.join(', ')}`,
      );
    }

    const updateData: any = { cooperationStatus: targetStatus };

    if (targetStatus === CooperationStatus.SIGNED && !microMajor.signDate) {
      updateData.signDate = new Date();
    }
    if (targetStatus === CooperationStatus.RUNNING && !microMajor.startDate) {
      updateData.startDate = new Date();
    }
    if (targetStatus === CooperationStatus.COMPLETED && !microMajor.endDate) {
      updateData.endDate = new Date();
    }

    const updatedMicroMajor = await this.prisma.microMajor.update({
      where: { id },
      data: updateData,
      include: { enterprise: true },
    });

    if (targetStatus === CooperationStatus.COMPLETED) {
      try {
        await this.handleMicroMajorCompletion(id);
      } catch (error) {
        console.error('微专业结项联动处理失败:', error);
      }
    }

    return updatedMicroMajor;
  }

  private async handleMicroMajorCompletion(microMajorId: string) {
    const adminUser = { role: Role.ADMIN, id: 'system' };

    const incompleteProjects = await this.prisma.project.findMany({
      where: {
        microMajorId,
        status: {
          notIn: [ProjectStatus.COMPLETED, ProjectStatus.CANCELLED],
        },
      },
    });

    for (const project of incompleteProjects) {
      try {
        const updateData: any = { status: ProjectStatus.COMPLETED };
        if (!project.actualEndDate) {
          updateData.actualEndDate = new Date();
        }

        await this.prisma.project.update({
          where: { id: project.id },
          data: updateData,
        });

        await this.trainingOutcomeService.generateAppraisal(
          project.id,
          adminUser,
        );
      } catch (error) {
        console.error(`自动结项项目 ${project.id} 失败:`, error);
      }
    }
  }

  async addSchoolMentor(id: string, schoolMentorId: string) {
    await this.findOne(id);
    const mentor = await this.prisma.schoolMentor.findUnique({
      where: { id: schoolMentorId },
    });
    if (!mentor) {
      throw new NotFoundException('校内导师不存在');
    }

    return this.prisma.microMajor.update({
      where: { id },
      data: {
        schoolMentors: {
          connect: { id: schoolMentorId },
        },
      },
      include: { schoolMentors: true },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.microMajor.delete({ where: { id } });
  }
}
