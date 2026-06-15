import { IsString, IsOptional, IsDateString } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  name: string;

  @IsString()
  description: string;

  @IsString()
  requirements: string;

  @IsString()
  difficulty: string;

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

export class UpdateProjectDto {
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
  difficulty?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsDateString()
  actualEndDate?: string;
}

export class JoinProjectDto {
  @IsString()
  projectId: string;

  @IsString()
  enrollmentId: string;

  @IsString()
  role: string;
}

export class LeaveProjectDto {
  @IsOptional()
  @IsString()
  reason?: string;
}
