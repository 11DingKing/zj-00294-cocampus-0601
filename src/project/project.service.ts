import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateProjectDto,
  UpdateProjectDto,
  JoinProjectDto,
} from './dto/project.dto';
import { Role, ProjectStatus, CooperationStatus } from '../common/enums';
import { TrainingOutcomeService } from '../training-outcome/training-outcome.service';

@Injectable()
export class ProjectService {
  constructor(
    private prisma: PrismaService,
    private trainingOutcomeService: TrainingOutcomeService,
  ) {}

  async create(dto: CreateProjectDto) {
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
      throw new BadRequestException('只有运行中的微专业才能发布项目');
    }

    return this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description,
        requirements: dto.requirements,
        difficulty: dto.difficulty,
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
    return this.prisma.project.findMany({
      include: {
        enterprise: true,
        microMajor: true,
        mentor: { include: { user: { select: { id: true, realName: true } } } },
        _count: { select: { teamMembers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        enterprise: true,
        microMajor: true,
        mentor: { include: { user: { select: { id: true, realName: true } } } },
        teamMembers: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            enrollment: true,
          },
        },
      },
    });
    if (!project) {
      throw new NotFoundException('项目不存在');
    }
    return project;
  }

  async update(id: string, dto: UpdateProjectDto, currentUser: any) {
    const project = await this.findOne(id);

    if (currentUser.role === Role.ENTERPRISE_MENTOR) {
      const mentor = await this.prisma.enterpriseMentor.findUnique({
        where: { userId: currentUser.id },
      });
      if (!mentor || mentor.id !== project.mentorId) {
        throw new ForbiddenException('只有项目导师或管理员可以修改');
      }
    } else if (currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('无权修改');
    }

    const data: any = { ...dto };
    if (dto.startDate) data.startDate = new Date(dto.startDate);
    if (dto.endDate) data.endDate = new Date(dto.endDate);
    if (dto.actualEndDate) data.actualEndDate = new Date(dto.actualEndDate);

    return this.prisma.project.update({
      where: { id },
      data,
      include: { enterprise: true, microMajor: true },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.project.delete({ where: { id } });
  }

  async joinProject(dto: JoinProjectDto, currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以加入项目');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    const project = await this.findOne(dto.projectId);
    if (
      project.status !== ProjectStatus.NOT_STARTED &&
      project.status !== ProjectStatus.IN_PROGRESS
    ) {
      throw new BadRequestException('该项目不接受新成员');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
    });
    if (!enrollment || enrollment.studentId !== student.id) {
      throw new ForbiddenException('无效的报名记录');
    }

    if (enrollment.microMajorId !== project.microMajorId) {
      throw new BadRequestException('只能加入所在微专业的项目');
    }

    const existingMember = await this.prisma.projectTeamMember.findUnique({
      where: {
        projectId_studentId: {
          projectId: dto.projectId,
          studentId: student.id,
        },
      },
    });
    if (existingMember && !existingMember.leaveDate) {
      throw new ConflictException('您已加入该项目');
    }

    if (existingMember && existingMember.leaveDate) {
      return this.prisma.projectTeamMember.update({
        where: { id: existingMember.id },
        data: {
          role: dto.role,
          joinDate: new Date(),
          leaveDate: null,
        },
        include: {
          project: true,
          student: {
            include: { user: { select: { id: true, realName: true } } },
          },
        },
      });
    }

    return this.prisma.projectTeamMember.create({
      data: {
        projectId: dto.projectId,
        enrollmentId: dto.enrollmentId,
        studentId: student.id,
        role: dto.role,
      },
      include: {
        project: true,
        student: {
          include: { user: { select: { id: true, realName: true } } },
        },
      },
    });
  }

  async leaveProject(memberId: string, currentUser: any) {
    const member = await this.prisma.projectTeamMember.findUnique({
      where: { id: memberId },
      include: { student: true },
    });
    if (!member) {
      throw new NotFoundException('成员记录不存在');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student || member.studentId !== student.id) {
      throw new ForbiddenException('无权退出他人的项目');
    }

    return this.prisma.projectTeamMember.update({
      where: { id: memberId },
      data: {
        leaveDate: new Date(),
      },
      include: { project: true },
    });
  }

  async getMyProjects(currentUser: any) {
    if (currentUser.role !== Role.STUDENT) {
      throw new ForbiddenException('只有学生可以查看');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId: currentUser.id },
    });
    if (!student) {
      throw new NotFoundException('学生信息不存在');
    }

    return this.prisma.projectTeamMember.findMany({
      where: {
        studentId: student.id,
        leaveDate: null,
      },
      include: {
        project: {
          include: {
            enterprise: true,
            mentor: {
              include: { user: { select: { id: true, realName: true } } },
            },
          },
        },
      },
      orderBy: { joinDate: 'desc' },
    });
  }

  async updateProjectStatus(
    id: string,
    status: ProjectStatus,
    currentUser: any,
  ) {
    const project = await this.findOne(id);

    if (currentUser.role === Role.ENTERPRISE_MENTOR) {
      const mentor = await this.prisma.enterpriseMentor.findUnique({
        where: { userId: currentUser.id },
      });
      if (!mentor || mentor.id !== project.mentorId) {
        throw new ForbiddenException('只有项目导师或管理员可以修改状态');
      }
    } else if (currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('无权修改');
    }

    const updateData: any = { status };
    if (status === ProjectStatus.IN_PROGRESS && !project.startDate) {
      updateData.startDate = new Date();
    }
    if (status === ProjectStatus.COMPLETED && !project.actualEndDate) {
      updateData.actualEndDate = new Date();
    }

    const updatedProject = await this.prisma.project.update({
      where: { id },
      data: updateData,
      include: { enterprise: true, microMajor: true },
    });

    if (status === ProjectStatus.COMPLETED) {
      try {
        await this.trainingOutcomeService.generateAppraisal(id, currentUser);
      } catch (error) {
        console.error('自动生成实训鉴定失败:', error);
      }
    }

    return updatedProject;
  }
}
