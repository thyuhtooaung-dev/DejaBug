import { z } from 'zod';

export const relearnPromptSchema = z.object({
  question: z.string().min(10),
  hint: z.string().min(5),
  answer: z.string().min(10),
  takeaway_my: z.string().min(5),
});

export type RelearnPromptOutput = z.infer<typeof relearnPromptSchema>;

export interface RelearnCard {
  bugId: number;
  title: string;
  framework: string;
  question: string;
  hint: string;
  answer: string;
  takeawayMy: string;
}
