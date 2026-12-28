import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { FRAMEWORKS } from '../../bugs/bug-analysis.schema.js';

export class GenerateRelearnDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  count?: number;

  @IsOptional()
  @IsIn(FRAMEWORKS)
  framework?: (typeof FRAMEWORKS)[number];
}
