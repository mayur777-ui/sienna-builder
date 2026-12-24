import { z } from 'zod';

const endpointFieldSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(['string', 'number', 'boolean']).default('string'),
  required: z.boolean().default(false),
});

const externalEndpointSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  method: z.enum(['GET', 'POST']).default('GET'),
  category: z.enum(['request', 'response']).default('request'),
  params_type: z.enum(['query', 'path']).optional(),
  headers: z.record(z.string()).default({}),
  fields: z.array(endpointFieldSchema).default([]),
});

const aiConfigSchema = z.object({
  api_key: z.string().min(1),
  base_url: z.string().url().optional().or(z.literal('')),
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0.7),
  same_model_for_all: z.boolean().default(true),
  generator_model: z.string().optional(),
});

const greetingSchema = z.object({
  type: z.enum(['static', 'ai']).default('static'),
  message: z.string().optional(),
  prompt: z.string().optional(),
});

export const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  mode: z.enum(['flows', 'agent']).default('flows'),
  ai_config: aiConfigSchema,
  external_endpoints: z.array(externalEndpointSchema).default([]),
  greeting: greetingSchema.default({ type: 'static', message: '¡Hola! ¿En qué puedo ayudarte?' }),
});

export const updateProjectSchema = createProjectSchema.partial().extend({
  // null means "clear the default endpoint"; absence means "leave unchanged".
  default_endpoint_id: z.string().nullable().optional(),
});

export const addEndpointSchema = externalEndpointSchema;

export const updateEndpointSchema = externalEndpointSchema.partial();

export type CreateProjectDto = z.infer<typeof createProjectSchema>;
export type UpdateProjectDto = z.infer<typeof updateProjectSchema>;
