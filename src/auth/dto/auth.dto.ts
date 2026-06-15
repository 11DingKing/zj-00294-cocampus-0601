import { IsString, IsEnum, IsOptional, IsEmail } from 'class-validator';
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
}

export interface JwtPayload {
  sub: string;
  username: string;
  role: string;
}
