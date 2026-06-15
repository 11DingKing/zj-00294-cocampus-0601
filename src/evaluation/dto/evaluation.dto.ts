import { IsString, IsInt, IsOptional, IsNumber, IsEnum } from 'class-validator';
import { EvaluationType } from '../../common/enums';

export class CreateEvaluationDto {
  @IsEnum(EvaluationType)
  type: EvaluationType;

  @IsInt()
  stage: number;

  @IsString()
  title: string;

  @IsString()
  content: string;

  @IsInt()
  score: number;

  @IsOptional()
  @IsInt()
  maxScore?: number;

  @IsOptional()
  @IsNumber()
  weight?: number;

  @IsString()
  enrollmentId: string;

  @IsOptional()
  @IsString()
  applicationId?: string;
}

export class UpdateEvaluationDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsInt()
  score?: number;

  @IsOptional()
  @IsNumber()
  weight?: number;
}
