import { IsString, IsInt, IsOptional, IsEnum, Min, Max } from 'class-validator';
import { OutcomeType, FinalGrade } from '../../common/enums';

export class CreateTrainingOutcomeDto {
  @IsString()
  title: string;

  @IsString()
  description: string;

  @IsEnum(OutcomeType)
  type: OutcomeType;

  @IsOptional()
  @IsString()
  attachmentUrl?: string;

  @IsInt()
  stage: number;

  @IsString()
  projectId: string;

  @IsString()
  enrollmentId: string;
}

export class UpdateTrainingOutcomeDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  attachmentUrl?: string;
}

export class ReviewOutcomeDto {
  @IsInt()
  @Min(0)
  @Max(100)
  score: number;

  @IsOptional()
  @IsString()
  comment?: string;

  @IsOptional()
  @IsEnum(FinalGrade)
  grade?: FinalGrade;
}

export class GenerateAppraisalDto {
  @IsString()
  projectId: string;
}
