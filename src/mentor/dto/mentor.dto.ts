import { IsString, IsOptional } from 'class-validator';

export class UpdateSchoolMentorDto {
  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  researchField?: string;
}

export class UpdateEnterpriseMentorDto {
  @IsOptional()
  @IsString()
  enterpriseId?: string;

  @IsOptional()
  @IsString()
  position?: string;

  @IsOptional()
  @IsString()
  expertise?: string;
}
