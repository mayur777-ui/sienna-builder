import { z } from 'zod';

const paramMappingSchema = z.object({
  param_name: z.string().min(1),
  field_label: z.string().min(1),
  required: z.boolean().default(true),
  type: z.enum(['string', 'number', 'boolean', 'array']).default('string'),
  source: z.enum(['user_input', 'static', 'context', 'ignore']).default('user_input'),
  static_value: z.string().optional(),
  missing_message: z.string().optional(),
});

const flowInputSchema = z.object({
  endpoint_id: z.string().min(1),
  param_mapping: z.array(paramMappingSchema).default([]),
});

const flowOutputSchema = z.object({
  response_mode: z.enum(['static', 'ai']).default('static'),
  success_template: z.string().default('{{result}}'),
  empty_template: z.string().default('No encontré resultados para tu búsqueda.'),
  error_template: z.string().default('Ocurrió un error al procesar tu solicitud.'),
  success_prompt: z.string().default(''),
  empty_prompt: z.string().default(''),
  response_endpoint_id: z.string().optional(),
});

export const createFlowSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1),
  // Optional so the wizard can create a draft flow before writing the trigger.
  trigger_prompt: z.string().min(1).optional(),
  priority: z.number().default(0),
  active: z.boolean().default(true),
  // nullable so the wizard can send `null` to clear an existing endpoint/params.
  input: flowInputSchema.nullable().optional(),
  output: flowOutputSchema.default({}),
});

export const updateFlowSchema = createFlowSchema.partial();

export const reorderFlowsSchema = z.object({
  ordered_ids: z.array(z.string()).min(1),
});

export const generateTriggerSchema = z.object({
  description: z.string().min(1).max(500),
  refinements: z.object({
    also_when: z.array(z.string()).optional(),
    except_when: z.array(z.string()).optional(),
    not_confuse_with: z.array(z.string()).optional(),
  }).optional(),
});

export const testTriggerSchema = z.object({
  message: z.string().min(1).max(2000),
});

export const previewResponseSchema = z.object({
  prompt: z.string().min(1),
});

export type PreviewResponseRequest = z.infer<typeof previewResponseSchema>;

export type CreateFlowDto = z.infer<typeof createFlowSchema>;
export type UpdateFlowDto = z.infer<typeof updateFlowSchema>;
