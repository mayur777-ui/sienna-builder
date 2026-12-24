import OpenAI from 'openai';
import axios from 'axios';
import { IAiConfig, IExternalEndpoint } from '../models/Project';
import { IFlowDocument } from '../models/Flow';
import { logger } from '../config/logger';

function buildClient(aiConfig: IAiConfig, useGenerator = false): OpenAI {
  const model = resolveModel(aiConfig, useGenerator);
  void model; // model is used per-call, not here
  return new OpenAI({
    apiKey: aiConfig.api_key,
    baseURL: aiConfig.base_url || undefined,
  });
}

/** Returns the model to use: generator_model when configured and applicable, otherwise main model. */
export function resolveModel(aiConfig: IAiConfig, useGenerator = false): string {
  if (useGenerator && !aiConfig.same_model_for_all && aiConfig.generator_model) {
    return aiConfig.generator_model;
  }
  return aiConfig.model;
}

/**
 * Strip chain-of-thought reasoning that some models (DeepSeek-R1, QwQ, …) emit
 * wrapped in <think>…</think>. Without this the trace leaks into user-facing
 * output (greetings, agent replies, generated triggers) and breaks parsing of
 * bare flow IDs / JSON. Also tolerates an unclosed <think> tag (output truncated
 * by max_tokens) by dropping everything after the opening tag.
 */
export function stripReasoning(content: string): string {
  if (!content) return content;
  return content
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .trim();
}

// ─── Chat core ────────────────────────────────────────────────────────────────

/**
 * Parse a JSON object from a model response, tolerating markdown code fences
 * and surrounding prose. Throws when no object can be found, so callers fall
 * back via try/catch.
 */
function parseJsonResponse(content: string): Record<string, unknown> {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : content;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object found in model response');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
}

export async function evaluateTriggers(
  message: string,
  flows: IFlowDocument[],
  aiConfig: IAiConfig
): Promise<string | null> {
  const client = buildClient(aiConfig);

  const flowList = flows
    .map(
      (f) =>
        `ID: "${f._id}" | Name: "${f.name}" | Description: "${f.description}" | Trigger: ${f.trigger_prompt}`
    )
    .join('\n');

  const completion = await client.chat.completions.create({
    model: aiConfig.model,
    temperature: 0,
    max_tokens: 60,
    messages: [
      {
        role: 'system',
        content: `You are an intent classifier for a chatbot. Given a user message, identify which flow should handle it.

Available flows:
${flowList}

Rules:
- Respond with ONLY the exact flow ID (e.g. "507f1f77bcf86cd799439011")
- Respond with "none" if no flow matches
- No explanations, no extra text`,
      },
      { role: 'user', content: message },
    ],
  });

  const result = stripReasoning(completion.choices[0]?.message.content ?? '') || 'none';
  if (result === 'none') return null;

  const isValid = flows.some((f) => f._id.toString() === result);
  if (!isValid) {
    logger.warn({ result }, 'AI returned unrecognized flow ID');
    return null;
  }

  return result;
}

export async function extractParams(
  message: string,
  params: { param_name: string; field_label: string; type: string }[],
  aiConfig: IAiConfig
): Promise<Record<string, unknown>> {
  if (params.length === 0) return {};

  const client = buildClient(aiConfig);

  const paramList = params
    .map((p) => `- "${p.param_name}" (${p.type}): ${p.field_label}`)
    .join('\n');

  // Build example response based on params present
  const hasArray = params.some(p => p.type === 'array');
  const hasNonArray = params.some(p => p.type !== 'array');

  let exampleResponse = '';
  if (hasArray && hasNonArray) {
    exampleResponse = `Example response: {"city": "Madrid", "rooms": 3, "amenities": ["pool", "gym", "wifi"]}`;
  } else if (hasArray) {
    exampleResponse = `Example response: {"amenities": ["pool", "gym", "wifi"]}`;
  } else {
    exampleResponse = `Example response: {"city": "Madrid", "rooms": 3}`;
  }

  const arrayInstructions = hasArray
    ? `\n\nIMPORTANT: For array types, return a JSON array of strings. Example: if user says "pool, gym and wifi", return {"amenities": ["pool", "gym", "wifi"]}.`
    : '';

  try {
    const completion = await client.chat.completions.create({
      model: aiConfig.model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Extract the following parameters from the user message. Return a JSON object with ONLY the parameters found. Omit parameters not present in the message.

Parameters:
${paramList}${arrayInstructions}

${exampleResponse}`,
        },
        { role: 'user', content: message },
      ],
    });

    const content = completion.choices[0]?.message.content;
    if (!content) return {};
    return parseJsonResponse(stripReasoning(content));
  } catch (err) {
    logger.warn({ err }, 'Failed to extract params');
    return {};
  }
}

// ─── Connection ───────────────────────────────────────────────────────────────

export async function testConnection(aiConfig: IAiConfig): Promise<string> {
  const client = buildClient(aiConfig);

  const completion = await client.chat.completions.create({
    model: aiConfig.model,
    temperature: 0,
    max_tokens: 10,
    messages: [{ role: 'user', content: 'ping' }],
  });

  return stripReasoning(completion.choices[0]?.message.content ?? '') || 'ok';
}

// ─── Greeting ─────────────────────────────────────────────────────────────────

export async function generateGreeting(prompt: string, aiConfig: IAiConfig): Promise<string> {
  const client = buildClient(aiConfig);

  const completion = await client.chat.completions.create({
    model: aiConfig.model,
    temperature: aiConfig.temperature,
    max_tokens: 150,
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: 'greeting' },
    ],
  });

  return stripReasoning(completion.choices[0]?.message.content ?? '') || '¡Hola! ¿En qué puedo ayudarte?';
}

/**
 * Generate a flow's user-facing response from a prompt that has already been
 * Mustache-rendered with the endpoint data (so it contains the real values).
 * Used when a flow's output.response_mode === 'ai'. Callers fall back to the
 * static template on failure/empty.
 */
export async function generateFlowResponse(prompt: string, aiConfig: IAiConfig): Promise<string> {
  const client = buildClient(aiConfig);

  const completion = await client.chat.completions.create({
    model: aiConfig.model,
    temperature: aiConfig.temperature,
    max_tokens: 500,
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: 'Redactá la respuesta final para el usuario siguiendo las instrucciones.' },
    ],
  });

  return stripReasoning(completion.choices[0]?.message.content ?? '');
}

// ─── Agent mode (tool calling) ───────────────────────────────────────────────

export function endpointsToTools(endpoints: IExternalEndpoint[]): {
  tools: OpenAI.Chat.ChatCompletionTool[];
  toolMap: Map<string, IExternalEndpoint>;
} {
  const tools: OpenAI.Chat.ChatCompletionTool[] = [];
  const toolMap = new Map<string, IExternalEndpoint>();
  const usedNames = new Set<string>();

  for (const ep of endpoints) {
    // Disambiguate endpoints whose names normalize identically, so a tool call
    // never routes to the wrong endpoint via executeEndpoint.
    const base = ep.name.replace(/\s+/g, '_').toLowerCase() || 'tool';
    let name = base;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${base}_${suffix++}`;
    }
    usedNames.add(name);
    toolMap.set(name, ep);

    tools.push({
      type: 'function' as const,
      function: {
        name,
        description: `${ep.name} — ${ep.method} ${ep.url}`,
        parameters: {
          type: 'object',
          properties: Object.fromEntries(
            ep.fields.map((f) => [f.name, { type: f.type, description: f.label }])
          ),
          required: ep.fields.filter((f) => f.required).map((f) => f.name),
        },
      },
    });
  }

  return { tools, toolMap };
}

async function executeEndpoint(
  toolName: string,
  args: Record<string, unknown>,
  toolMap: Map<string, IExternalEndpoint>
): Promise<unknown> {
  const ep = toolMap.get(toolName);
  if (!ep) throw new Error(`Tool "${toolName}" not found`);

  const isGet = ep.method === 'GET';
  const response = await axios({
    method: ep.method.toLowerCase() as 'get' | 'post' | 'put' | 'delete' | 'patch',
    url: ep.url,
    headers: ep.headers as Record<string, string>,
    ...(isGet ? { params: args } : { data: args }),
    timeout: 10_000,
  });

  return response.data;
}

const MAX_TOOL_ITERATIONS = 10;

export async function chatWithTools(
  userMessage: string,
  history: OpenAI.Chat.ChatCompletionMessageParam[],
  endpoints: IExternalEndpoint[],
  aiConfig: IAiConfig,
  systemPrompt = 'Eres un asistente útil. Usa las herramientas disponibles para responder.'
): Promise<string> {
  const client = buildClient(aiConfig);
  const { tools, toolMap } = endpointsToTools(endpoints);

  // buildHistory() may already include the latest persisted user message
  const lastHistoryMsg = history[history.length - 1];
  const hasLatestUserMsg =
    lastHistoryMsg?.role === 'user' && lastHistoryMsg?.content === userMessage;

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...history,
    ...(hasLatestUserMsg ? [] : [{ role: 'user' as const, content: userMessage }]),
  ];

  for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
    const response = await client.chat.completions.create({
      model: aiConfig.model,
      temperature: aiConfig.temperature,
      messages,
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: tools.length > 0 ? 'auto' : undefined,
    });

    const choice = response.choices[0];
    const assistantMsg = choice.message;
    messages.push(assistantMsg);

    if (!assistantMsg.tool_calls?.length) {
      return stripReasoning(assistantMsg.content ?? '');
    }

    for (const call of assistantMsg.tool_calls) {
      let result: unknown;
      try {
        const args = JSON.parse(call.function.arguments) as Record<string, unknown>;
        result = await executeEndpoint(call.function.name, args, toolMap);
        logger.info({ tool: call.function.name, args }, 'Tool executed');
      } catch (err) {
        result = { error: err instanceof Error ? err.message : 'Error calling tool' };
        logger.warn({ tool: call.function.name, err }, 'Tool call failed');
      }

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  logger.warn({ model: aiConfig.model }, 'chatWithTools reached max tool iterations');
  return 'Lo siento, no pude completar la operación dentro del límite de pasos.';
}

// ─── Phase 2: Trigger generation ─────────────────────────────────────────────

export interface TriggerRefinements {
  also_when?: string[];
  except_when?: string[];
  not_confuse_with?: string[];
}

export async function generateTriggerPrompt(
  flowName: string,
  description: string,
  otherFlows: IFlowDocument[],
  aiConfig: IAiConfig,
  refinements?: TriggerRefinements
): Promise<string> {
  const client = buildClient(aiConfig, true);
  const model = resolveModel(aiConfig, true);

  const contextSection =
    otherFlows.length > 0
      ? `\n\nExisting flows to differentiate from:\n${otherFlows
          .map((f) => `- "${f.name}": ${f.trigger_prompt}`)
          .join('\n')}`
      : '';

  let refinementSection = '';
  if (refinements) {
    const parts: string[] = [];
    if (refinements.also_when?.length) {
      parts.push(`Also activate when: ${refinements.also_when.join(', ')}`);
    }
    if (refinements.except_when?.length) {
      parts.push(`Do NOT activate when: ${refinements.except_when.join(', ')}`);
    }
    if (refinements.not_confuse_with?.length) {
      parts.push(`Do not confuse with: ${refinements.not_confuse_with.join(', ')}`);
    }
    if (parts.length > 0) refinementSection = `\n\nRefinements:\n${parts.join('\n')}`;
  }

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.4,
    max_tokens: 300,
    messages: [
      {
        role: 'system',
        content: `You are helping configure a chatbot intent classifier.

Create a trigger_prompt for a flow named "${flowName}" that: ${description}${contextSection}${refinementSection}

The trigger_prompt must:
1. Clearly state when a user message should activate this flow
2. Include concrete keywords and example phrasings
3. Be distinct from the other existing flows
4. Respect the refinement constraints provided

Return ONLY the trigger_prompt text. No explanations, no preamble.`,
      },
      { role: 'user', content: 'Generate the trigger prompt.' },
    ],
  });

  return stripReasoning(completion.choices[0]?.message.content ?? '');
}

// ─── Phase 2: Test trigger ────────────────────────────────────────────────────

export interface TriggerTestResult {
  matched: boolean;
  confidence: 'high' | 'medium' | 'low' | 'none';
  reason: string;
}

export async function testTrigger(
  message: string,
  targetFlow: IFlowDocument,
  allFlows: IFlowDocument[],
  aiConfig: IAiConfig
): Promise<TriggerTestResult> {
  const client = buildClient(aiConfig, true);
  const model = resolveModel(aiConfig, true);

  const otherFlowsSection =
    allFlows.length > 1
      ? `\n\nOther active flows (for context):\n${allFlows
          .filter((f) => f._id.toString() !== targetFlow._id.toString())
          .map((f) => `- "${f.name}": ${f.trigger_prompt}`)
          .join('\n')}`
      : '';

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are testing whether a user message activates a specific chatbot flow.

Target flow: "${targetFlow.name}"
Trigger condition: ${targetFlow.trigger_prompt}${otherFlowsSection}

Would the user message below activate the target flow?

Respond with JSON: {"matched": true/false, "confidence": "high|medium|low|none", "reason": "one short sentence"}`,
        },
        { role: 'user', content: message },
      ],
    });

    const content = completion.choices[0]?.message.content;
    if (!content) return { matched: false, confidence: 'none', reason: 'No response from AI' };
    return JSON.parse(stripReasoning(content)) as TriggerTestResult;
  } catch (err) {
    logger.warn({ err }, 'testTrigger failed');
    return { matched: false, confidence: 'none', reason: 'Error evaluating trigger' };
  }
}

// ─── Phase 3: Competition ─────────────────────────────────────────────────────

export interface CompetitionResult {
  compete: boolean;
  reason: string;
}

export async function checkCompetition(
  flowA: IFlowDocument,
  flowB: IFlowDocument,
  aiConfig: IAiConfig
): Promise<CompetitionResult> {
  const client = buildClient(aiConfig, true);
  const model = resolveModel(aiConfig, true);

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Analyze if two chatbot flows could be activated by the same user message.

Flow A: "${flowA.name}" — Trigger: ${flowA.trigger_prompt}
Flow B: "${flowB.name}" — Trigger: ${flowB.trigger_prompt}

Respond with JSON: {"compete": true/false, "reason": "one sentence"}`,
        },
        { role: 'user', content: 'Analyze.' },
      ],
    });

    const content = completion.choices[0]?.message.content;
    if (!content) return { compete: false, reason: '' };
    return JSON.parse(stripReasoning(content)) as CompetitionResult;
  } catch {
    return { compete: false, reason: '' };
  }
}

// ─── Phase 3: Suggestions ─────────────────────────────────────────────────────

export interface Suggestion {
  type: 'param_extraction' | 'endpoint_error' | 'stuck_sessions' | 'unhandled_intents';
  flow_id?: string;
  flow_name?: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
}

interface StatsInput {
  stuckCount: number;
  unhandledCount: number;
  totalConversations: number;
  flowErrors: { flow_id: string; flow_name: string; error_count: number; total_count: number }[];
}

export function computeSuggestions(stats: StatsInput): Suggestion[] {
  const suggestions: Suggestion[] = [];

  const stuckRate =
    stats.totalConversations > 0 ? stats.stuckCount / stats.totalConversations : 0;
  if (stuckRate > 0.2) {
    suggestions.push({
      type: 'stuck_sessions',
      message: `${Math.round(stuckRate * 100)}% de conversaciones quedan sin completarse. Revisá los mensajes de solicitud de parámetros.`,
      severity: stuckRate > 0.4 ? 'high' : 'medium',
    });
  }

  const unhandledRate =
    stats.totalConversations > 0 ? stats.unhandledCount / stats.totalConversations : 0;
  if (unhandledRate > 0.15) {
    suggestions.push({
      type: 'unhandled_intents',
      message: `${Math.round(unhandledRate * 100)}% de mensajes no activan ningún flujo. Considerá agregar flujos o ajustar los triggers.`,
      severity: unhandledRate > 0.3 ? 'high' : 'medium',
    });
  }

  for (const fe of stats.flowErrors) {
    const errorRate = fe.total_count > 0 ? fe.error_count / fe.total_count : 0;
    if (errorRate > 0.2 && fe.total_count >= 3) {
      suggestions.push({
        type: 'endpoint_error',
        flow_id: fe.flow_id,
        flow_name: fe.flow_name,
        message: `El flujo "${fe.flow_name}" falla en el ${Math.round(errorRate * 100)}% de los casos al llamar el endpoint.`,
        severity: 'high',
      });
    }
  }

  return suggestions;
}
