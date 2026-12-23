import { z } from 'zod';

export const FRAMEWORKS = [
  'nestjs',
  'nextjs',
  'laravel',
  'postgres',
  'docker',
  'other',
] as const;

export const bugAnalysisSchema = z.object({
  title: z.string().min(3).max(255),
  framework: z.enum(FRAMEWORKS),
  root_cause: z.string().min(3),
  tags: z
    .array(z.string().min(1))
    .min(2)
    .max(5)
    .transform((tags) => tags.map((tag) => tag.trim().toLowerCase())),
  explanation_my: z.string().min(3),
});

export type BugAnalysis = z.infer<typeof bugAnalysisSchema>;
