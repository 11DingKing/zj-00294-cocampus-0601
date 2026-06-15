import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  UpdateSchoolMentorDto,
  UpdateEnterpriseMentorDto,
} from './dto/mentor.dto';
import { Role } from '../common/enums';

@Injectable()
export class MentorService {
  constructor(private prisma: PrismaService) {}

  async findAllSchoolMentors() {
    return this.prisma.schoolMentor.findMany({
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
        microMajors: true,
      },
    });
  }

  async findAllEnterpriseMentors() {
    return this.prisma.enterpriseMentor.findMany({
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
        enterprise: true,
        projects: true,
        positions: true,
      },
    });
  }

  async findSchoolMentor(id: string) {
    const mentor = await this.prisma.schoolMentor.findUnique({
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
        microMajors: true,
        enrollments: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            microMajor: true,
          },
        },
      },
    });
    if (!mentor) {
      throw new NotFoundException('校内导师不存在');
    }
    return mentor;
  }

  async findEnterpriseMentor(id: string) {
    const mentor = await this.prisma.enterpriseMentor.findUnique({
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
        enterprise: true,
        projects: true,
        positions: true,
        enrollments: {
          include: {
            student: {
              include: { user: { select: { id: true, realName: true } } },
            },
            microMajor: true,
          },
        },
      },
    });
    if (!mentor) {
      throw new NotFoundException('企业导师不存在');
    }
    return mentor;
  }

  async updateSchoolMentor(
    id: string,
    dto: UpdateSchoolMentorDto,
    currentUser: any,
  ) {
    const mentor = await this.findSchoolMentor(id);
    if (currentUser.role !== Role.ADMIN && mentor.userId !== currentUser.id) {
      throw new ForbiddenException('无权修改他人信息');
    }
    return this.prisma.schoolMentor.update({
      where: { id },
      data: dto,
      include: { user: { select: { id: true, realName: true } } },
    });
  }

  async updateEnterpriseMentor(
    id: string,
    dto: UpdateEnterpriseMentorDto,
    currentUser: any,
  ) {
    const mentor = await this.findEnterpriseMentor(id);
    if (currentUser.role !== Role.ADMIN && mentor.userId !== currentUser.id) {
      throw new ForbiddenException('无权修改他人信息');
    }
    return this.prisma.enterpriseMentor.update({
      where: { id },
      data: dto,
      include: { user: { select: { id: true, realName: true } } },
    });
  }
}
