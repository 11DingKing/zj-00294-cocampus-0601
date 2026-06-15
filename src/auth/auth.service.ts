import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto, JwtPayload } from './dto/auth.dto';
import { Role } from '../common/enums';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findFirst({
      where: { username: dto.username },
    });
    if (existing) {
      throw new ConflictException('用户名已存在');
    }

    if (dto.email) {
      const existingEmail = await this.prisma.user.findFirst({
        where: { email: dto.email },
      });
      if (existingEmail) {
        throw new ConflictException('该邮箱已被注册');
      }
    }

    if (dto.phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: { phone: dto.phone },
      });
      if (existingPhone) {
        throw new ConflictException('该手机号已被注册');
      }
    }

    if (dto.role === Role.ENTERPRISE_MENTOR) {
      if (!dto.enterpriseId) {
        throw new BadRequestException('企业导师注册必须选择所属企业');
      }
      const enterprise = await this.prisma.enterprise.findUnique({
        where: { id: dto.enterpriseId },
      });
      if (!enterprise) {
        throw new NotFoundException('所选企业不存在');
      }
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        password: hashedPassword,
        realName: dto.realName,
        role: dto.role,
        email: dto.email,
        phone: dto.phone,
      },
    });

    if (dto.role === Role.SCHOOL_MENTOR) {
      await this.prisma.schoolMentor.create({
        data: {
          userId: user.id,
          department: dto.department || '',
          title: dto.title || '',
          researchField: dto.researchField || '',
        },
      });
    } else if (dto.role === Role.ENTERPRISE_MENTOR) {
      await this.prisma.enterpriseMentor.create({
        data: {
          userId: user.id,
          enterpriseId: dto.enterpriseId!,
          position: dto.position || '',
          expertise: dto.expertise || '',
        },
      });
    } else if (dto.role === Role.STUDENT) {
      await this.prisma.student.create({
        data: {
          userId: user.id,
          studentNo: dto.studentNo || '',
          department: dto.department || '',
          major: dto.major || '',
          grade: dto.grade || '',
          className: dto.className || '',
        },
      });
    }

    return this.generateToken(user.id, user.username, user.role);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });
    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    return this.generateToken(user.id, user.username, user.role);
  }

  private generateToken(userId: string, username: string, role: string) {
    const payload: JwtPayload = { sub: userId, username, role };
    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: userId,
        username,
        role,
      },
    };
  }
}
