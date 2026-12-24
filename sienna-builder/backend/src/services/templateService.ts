import Mustache from 'mustache';
import { IFlowOutput } from '../models/Flow';
import { IAiConfig } from '../models/Project';
import { generateFlowResponse } from './aiService';
import { logger } from '../config/logger';

type TemplateContext = Record<string, unknown>;

/**
 * Render a Mustache template with the given context.
 */
export function render(template: string, context: TemplateContext): string {
  return Mustache.render(template, context);
}

/**
 * Render ONE case (success or empty) of a flow's output, honouring response_mode.
 * - static mode (or AI mode with no prompt): Mustache-render the template.
 * - ai mode: Mustache-render the prompt with the data, then send to the LLM;
 *   fall back to the static template if the AI fails or returns nothing.
 */
async function renderCase(
  output: IFlowOutput,
  staticTemplate: string,
  prompt: string,
  context: TemplateContext,
  aiConfig: IAiConfig
): Promise<string> {
  if (output.response_mode !== 'ai') {
    return Mustache.render(staticTemplate, context);
  }
  if (!prompt.trim()) {
    return Mustache.render(staticTemplate, context);
  }
  try {
    const renderedPrompt = Mustache.render(prompt, context);
    const aiText = await generateFlowResponse(renderedPrompt, aiConfig);
    return aiText || Mustache.render(staticTemplate, context);
  } catch (err) {
    logger.error(
      { err },
      'AI flow response generation failed — falling back to static template'
    );
    return Mustache.render(staticTemplate, context);
  }
}

/**
 * Render a flow's response.
 *
 * Cases:
 * - No endpoint (hasEndpoint=false): fixed message — success template/prompt with an
 *   empty context. Never the error template (there was no endpoint to fail).
 * - Endpoint failed (response null/undefined): error template (always static).
 * - Endpoint returned empty (array/object): empty template/prompt.
 * - Endpoint returned data: success template/prompt.
 *
 * 'static' mode renders Mustache; 'ai' mode renders the prompt with the data then
 * asks the LLM (falling back to the static template on failure).
 */
export async function renderFlowResponse(
  output: IFlowOutput,
  endpointResponse: unknown,
  aiConfig: IAiConfig,
  hasEndpoint = true
): Promise<string> {
  // No endpoint → fixed response (success template/prompt, no data).
  if (!hasEndpoint) {
    return renderCase(output, output.success_template, output.success_prompt, {}, aiConfig);
  }

  // Endpoint failed → error template (static; no data to feed the AI).
  if (endpointResponse === null || endpointResponse === undefined) {
    return Mustache.render(output.error_template, {});
  }

  const context = buildContext(endpointResponse);

  const isEmpty =
    Array.isArray(endpointResponse)
      ? endpointResponse.length === 0
      : typeof endpointResponse === 'object' &&
        Object.keys(endpointResponse as object).length === 0;

  return isEmpty
    ? renderCase(output, output.empty_template, output.empty_prompt, context, aiConfig)
    : renderCase(output, output.success_template, output.success_prompt, context, aiConfig);
}

function buildContext(data: unknown): TemplateContext {
  if (Array.isArray(data)) {
    return { items: data };
  }
  if (typeof data === 'object' && data !== null) {
    return data as TemplateContext;
  }
  return { result: data };
}
