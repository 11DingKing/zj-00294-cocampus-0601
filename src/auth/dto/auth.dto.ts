import {
  IsString,
  IsEnum,
  IsOptional,
  IsEmail,
  ValidateIf,
} from 'class-validator';
import { Role } from '../../common/enums';

export class LoginDto {
  @IsString()
  username: string;

  @IsString()
  password: string;
}

export class RegisterDto {
  @IsString()
  username: string;

  @IsString()
  password: string;

  @IsString()
  realName: string;

  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @ValidateIf((o) => o.role === Role.ENTERPRISE_MENTOR)
  @IsString()
  enterpriseId?: string;

  @IsOptional()
  @IsString()
  position?: string;

  @IsOptional()
  @IsString()
  expertise?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  researchField?: string;

  @IsOptional()
  @IsString()
  studentNo?: string;

  @IsOptional()
  @IsString()
  major?: string;

  @IsOptional()
  @IsString()
  grade?: string;

  @IsOptional()
  @IsString()
  className?: string;
}

export interface JwtPayload {
  sub: string;
  username: string;
  role: string;
}
