import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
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
          department: '',
          title: '',
          researchField: '',
        },
      });
    } else if (dto.role === Role.ENTERPRISE_MENTOR) {
      await this.prisma.enterpriseMentor.create({
        data: {
          userId: user.id,
          enterpriseId: '',
          position: '',
          expertise: '',
        },
      });
    } else if (dto.role === Role.STUDENT) {
      await this.prisma.student.create({
        data: {
          userId: user.id,
          studentNo: '',
          department: '',
          major: '',
          grade: '',
          className: '',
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
