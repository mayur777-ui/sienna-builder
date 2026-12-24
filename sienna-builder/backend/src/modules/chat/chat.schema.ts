import { z } from 'zod';

export const chatRequestSchema = z.object({
  project_id: z.string().min(1),
  session_id: z.string().min(1),
  message: z.string().min(1).max(2000),
});

export const greetingRequestSchema = z.object({
  project_id: z.string().min(1),
  session_id: z.string().min(1),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type GreetingRequest = z.infer<typeof greetingRequestSchema>;
