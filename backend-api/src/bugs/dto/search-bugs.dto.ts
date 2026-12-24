import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { FRAMEWORKS } from '../bug-analysis.schema.js';

export class SearchBugsDto {
  @IsString()
  @MinLength(2)
  query!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  limit?: number;

  @IsOptional()
  @IsIn(FRAMEWORKS)
  framework?: (typeof FRAMEWORKS)[number];
}
