import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FRAMEWORKS } from '../bug-analysis.schema.js';

export class UpdateBugDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsIn(FRAMEWORKS)
  framework?: (typeof FRAMEWORKS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  project?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(5)
  errorLog?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  solution?: string;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(3)
  rootCause?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  explanationMy?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @IsString({ each: true })
  tags?: string[];
}
