import {
  IsString,
  IsInt,
  IsOptional,
  IsEnum,
  IsDateString,
} from 'class-validator';
import { CooperationStatus } from '../../common/enums';

export class CreateMicroMajorDto {
  @IsString()
  name: string;

  @IsString()
  code: string;

  @IsString()
  description: string;

  @IsInt()
  duration: number;

  @IsInt()
  credit: number;

  @IsInt()
  maxStudents: number;

  @IsString()
  enterpriseId: string;

  @IsOptional()
  @IsDateString()
  signDate?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class UpdateMicroMajorDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  duration?: number;

  @IsOptional()
  @IsInt()
  credit?: number;

  @IsOptional()
  @IsInt()
  maxStudents?: number;

  @IsOptional()
  @IsEnum(CooperationStatus)
  cooperationStatus?: CooperationStatus;

  @IsOptional()
  @IsDateString()
  signDate?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class TransitionStatusDto {
  @IsEnum(CooperationStatus)
  targetStatus: CooperationStatus;
}
