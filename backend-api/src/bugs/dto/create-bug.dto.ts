import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateBugDto {
  @IsString()
  @MinLength(5)
  errorLog!: string;

  @IsString()
  @MinLength(3)
  solution!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  project?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
