import { IsString, IsOptional } from 'class-validator';

export class CreateEnterpriseDto {
  @IsString()
  name: string;

  @IsString()
  industry: string;

  @IsString()
  scale: string;

  @IsString()
  description: string;

  @IsString()
  contactPerson: string;

  @IsString()
  contactPhone: string;

  @IsString()
  contactEmail: string;

  @IsString()
  address: string;

  @IsOptional()
  @IsString()
  logo?: string;
}

export class UpdateEnterpriseDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  industry?: string;

  @IsOptional()
  @IsString()
  scale?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  contactPerson?: string;

  @IsOptional()
  @IsString()
  contactPhone?: string;

  @IsOptional()
  @IsString()
  contactEmail?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  logo?: string;
}
