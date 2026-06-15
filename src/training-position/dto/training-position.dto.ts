import { IsString, IsInt, IsOptional, IsDateString } from 'class-validator';

export class CreateTrainingPositionDto {
  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsString()
  requirements: string;

  @IsString()
  department: string;

  @IsInt()
  totalQuota: number;

  @IsOptional()
  @IsInt()
  waitlistQuota?: number;

  @IsString()
  enterpriseId: string;

  @IsString()
  microMajorId: string;

  @IsOptional()
  @IsString()
  mentorId?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class UpdateTrainingPositionDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  requirements?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsInt()
  totalQuota?: number;

  @IsOptional()
  @IsInt()
  waitlistQuota?: number;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class ApplyPositionDto {
  @IsString()
  positionId: string;

  @IsString()
  enrollmentId: string;
}

export class ProcessApplicationDto {
  @IsString()
  status: string;

  @IsOptional()
  @IsString()
  rejectReason?: string;
}

export class WithdrawApplicationDto {
  @IsOptional()
  @IsString()
  withdrawReason?: string;
}
