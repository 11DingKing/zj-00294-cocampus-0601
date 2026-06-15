import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEnterpriseDto, UpdateEnterpriseDto } from './dto/enterprise.dto';

@Injectable()
export class EnterpriseService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateEnterpriseDto, userId: string) {
    return this.prisma.enterprise.create({
      data: {
        ...dto,
        createdById: userId,
      },
    });
  }

  async findAll() {
    return this.prisma.enterprise.findMany({
      include: {
        createdBy: { select: { id: true, realName: true } },
        microMajors: true,
        mentors: {
          include: { user: { select: { id: true, realName: true } } },
        },
        projects: true,
        positions: true,
      },
    });
  }

  async findOne(id: string) {
    const enterprise = await this.prisma.enterprise.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, realName: true } },
        microMajors: true,
        mentors: {
          include: { user: { select: { id: true, realName: true } } },
        },
        projects: true,
        positions: true,
      },
    });
    if (!enterprise) {
      throw new NotFoundException('企业不存在');
    }
    return enterprise;
  }

  async update(id: string, dto: UpdateEnterpriseDto) {
    await this.findOne(id);
    return this.prisma.enterprise.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.enterprise.delete({ where: { id } });
  }
}
