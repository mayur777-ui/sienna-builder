import axios from 'axios';
import type OpenAI from 'openai';
import { Project, IProjectDocument, IExternalEndpoint } from '../../models/Project';
import { Flow, IFlowDocument, IParamMapping } from '../../models/Flow';
import { Conversation, IConversationDocument } from '../../models/Conversation';
import { Message } from '../../models/Message';
import { AppError } from '../../shared/errors/AppError';
import { evaluateTriggers, extractParams, generateGreeting, chatWithTools } from '../../services/aiService';
import { renderFlowResponse } from '../../services/templateService';
import { logger } from '../../config/logger';

export interface ChatResult {
  response: string;
  session_id: string;
  state: {
    current_flow?: string;
    step: string;
    collected_params: Record<string, unknown>;
    pending_params: string[];
  };
  debug: {
    matched_flow_id?: string;
    matched_flow_name?: string;
    trigger_prompt_used?: string;
    extracted_params?: Record<string, unknown>;
    endpoint_response?: unknown;
    error?: string;
  };
}

export async function handleMessage(
  projectId: string,
  sessionId: string,
  userMessage: string
): Promise<ChatResult> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const conversation = await upsertConversation(projectId, sessionId);

  await Message.create({
    conversation_id: conversation._id,
    role: 'user',
    content: userMessage,
  });

  let responseText: string;
  let debug: ChatResult['debug'] = {};

  try {
    if (project.mode === 'agent') {
      const history = await buildHistory(conversation._id.toString());
      responseText = await chatWithTools(
        userMessage,
        history,
        project.external_endpoints,
        project.ai_config
      );
    } else if (conversation.state.step === 'collecting_params' && conversation.state.current_flow) {
      const flow = await Flow.findById(conversation.state.current_flow);

      if (!flow || !flow.active) {
        resetState(conversation);
        responseText = 'The previous flow is no longer available. How else can I help you?';
      } else {
        debug.matched_flow_id = flow._id.toString();
        debug.matched_flow_name = flow.name;
        debug.trigger_prompt_used = flow.trigger_prompt;
        const result = await continueParamCollection(conversation, flow, userMessage, project);
        responseText = result.response;
        debug = { ...debug, ...result.debug };
      }
    } else {
      const activeFlows = await Flow.find({ project_id: projectId, active: true }).sort({
        priority: 1,
      });

      if (activeFlows.length === 0) {
        responseText = 'No flows are configured yet. Please configure the chatbot first (or switch to Agent mode in Settings).';
      } else {
        const matchedFlowId = await evaluateTriggers(userMessage, activeFlows, project.ai_config);

        if (!matchedFlowId) {
          responseText = 'I could not understand your request. Could you please rephrase it?';
        } else {
          const flow = activeFlows.find((f) => f._id.toString() === matchedFlowId)!;
          debug.matched_flow_id = flow._id.toString();
          debug.matched_flow_name = flow.name;
          debug.trigger_prompt_used = flow.trigger_prompt;
          const result = await startFlow(conversation, flow, userMessage, project);
          responseText = result.response;
          debug = { ...debug, ...result.debug };
        }
      }
    }
  } catch (err) {
    logger.error({ err }, 'Error in chat service');
    if (err instanceof AppError) throw err;
    responseText = 'An unexpected error occurred. Please try again.';
    debug.error = err instanceof Error ? err.message : String(err);
  }

  await Message.create({
    conversation_id: conversation._id,
    role: 'assistant',
    content: responseText,
    metadata: debug,
  });

  await conversation.save();

  return {
    response: responseText,
    session_id: sessionId,
    state: {
      current_flow: conversation.state.current_flow?.toString(),
      step: conversation.state.step,
      collected_params: conversation.state.collected_params,
      pending_params: conversation.state.pending_params,
    },
    debug,
  };
}

export async function getGreeting(
  projectId: string,
  sessionId: string
): Promise<ChatResult> {
  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');

  const conversation = await upsertConversation(projectId, sessionId);

  let greetingText: string;
  const debug: ChatResult['debug'] = {};

  if (project.greeting.type === 'ai' && project.greeting.prompt) {
    try {
      greetingText = await generateGreeting(project.greeting.prompt, project.ai_config);
    } catch (err) {
      // Don't let a provider failure (bad key, wrong base_url, service down)
      // break the greeting — log the real cause and fall back to a static message
      // so the bot always has something to say. The reason is surfaced via debug.
      logger.error({ err }, 'AI greeting generation failed — falling back to static greeting');
      debug.error = `Failed to generate AI greeting: ${
        err instanceof Error ? err.message : String(err)
      }`;
      greetingText = project.greeting.message ?? 'Hello! How can I help you?';
    }
  } else {
    greetingText = project.greeting.message ?? 'Hello! How can I help you?';
  }

  await Message.create({
    conversation_id: conversation._id,
    role: 'assistant',
    content: greetingText,
  });

  return {
    response: greetingText,
    session_id: sessionId,
    state: {
      step: conversation.state.step,
      collected_params: conversation.state.collected_params,
      pending_params: conversation.state.pending_params,
    },
    debug,
  };
}

// ─── Private helpers ─────────────────────────────────────────────────────────

async function buildHistory(
  conversationId: string
): Promise<OpenAI.Chat.ChatCompletionMessageParam[]> {
  const messages = await Message.find({ conversation_id: conversationId })
    .sort({ createdAt: 1 })
    .limit(20)
    .select('role content');

  return messages.map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));
}

async function upsertConversation(
  projectId: string,
  sessionId: string
): Promise<IConversationDocument> {
  const conv = await Conversation.findOneAndUpdate(
    { project_id: projectId, session_id: sessionId },
    {
      $setOnInsert: {
        project_id: projectId,
        session_id: sessionId,
        state: { step: 'idle', collected_params: {}, pending_params: [] },
      },
    },
    { upsert: true, new: true }
  );
  return conv!;
}

async function startFlow(
  conversation: IConversationDocument,
  flow: IFlowDocument,
  message: string,
  project: IProjectDocument
): Promise<{ response: string; debug: ChatResult['debug'] }> {
  const debug: ChatResult['debug'] = {};

  if (!flow.input || flow.input.param_mapping.length === 0) {
    const endpointId = flow.input?.endpoint_id?.toString();
    const hasEndpoint = !!endpointId;
    const endpointResponse = endpointId
      ? await callEndpoint(findEndpoint(project, endpointId), {})
      : null;

    debug.endpoint_response = endpointResponse ?? undefined;
    resetState(conversation);
    return { response: await renderFlowResponse(flow.output, endpointResponse, project.ai_config, hasEndpoint), debug };
  }

  // Pre-populate static params; collect only user_input (and context as fallback)
  const staticParams = flow.input.param_mapping.filter((p) => p.source === 'static');
  for (const sp of staticParams) {
    if (sp.static_value !== undefined) {
      mergeParams(conversation, { [sp.param_name]: sp.static_value });
    }
  }

  // Extract params from message (only user_input params)
  const userInputParams = flow.input.param_mapping.filter(
    (p) => p.source === 'user_input' || p.source === 'context'
  );
  if (userInputParams.length > 0) {
    const extracted = await extractParams(message, userInputParams, project.ai_config);
    debug.extracted_params = extracted;
    mergeParams(conversation, extracted);
  }

  const missing = getMissingRequired(flow, conversation);

  if (missing.length > 0) {
    conversation.state.step = 'collecting_params';
    conversation.state.current_flow = flow._id;
    conversation.state.pending_params = missing;
    conversation.markModified('state');

    return { response: getQuestionFor(flow, missing[0]), debug };
  }

  return executeWithParams(conversation, flow, project, debug);
}

async function continueParamCollection(
  conversation: IConversationDocument,
  flow: IFlowDocument,
  message: string,
  project: IProjectDocument
): Promise<{ response: string; debug: ChatResult['debug'] }> {
  const debug: ChatResult['debug'] = {};

  if (!flow.input) {
    resetState(conversation);
    return { response: 'Flow completed.', debug };
  }

  const currentParamName = conversation.state.pending_params[0];
  const currentParam = flow.input.param_mapping.find((p) => p.param_name === currentParamName);

  if (currentParam && currentParam.source !== 'static' && currentParam.source !== 'ignore') {
    const extracted = await extractParams(message, [currentParam], project.ai_config);
    debug.extracted_params = extracted;

    if (extracted[currentParamName] !== undefined) {
      mergeParams(conversation, extracted);
      conversation.state.pending_params = conversation.state.pending_params.filter(
        (p) => p !== currentParamName
      );
      conversation.markModified('state');
    }
  }

  const stillMissing = getMissingRequired(flow, conversation);

  if (stillMissing.length > 0) {
    conversation.state.pending_params = stillMissing;
    conversation.markModified('state');
    return { response: getQuestionFor(flow, stillMissing[0]), debug };
  }

  return executeWithParams(conversation, flow, project, debug);
}

async function executeWithParams(
  conversation: IConversationDocument,
  flow: IFlowDocument,
  project: IProjectDocument,
  debug: ChatResult['debug']
): Promise<{ response: string; debug: ChatResult['debug'] }> {
  let endpointResponse: unknown = null;

  if (flow.input?.endpoint_id) {
    const endpoint = findEndpoint(project, flow.input.endpoint_id.toString());

    // Build params: exclude 'ignore' source params
    const params = Object.fromEntries(
      Object.entries(conversation.state.collected_params).filter(([key]) => {
        const mapping = flow.input?.param_mapping.find((p) => p.param_name === key);
        return !mapping || mapping.source !== 'ignore';
      })
    );

    // Get param mapping for array type handling
    const paramMapping = flow.input?.param_mapping ?? [];

    try {
      endpointResponse = await callEndpoint(endpoint, params, paramMapping);
      debug.endpoint_response = endpointResponse;
    } catch (err) {
      logger.error({ err }, 'External endpoint call failed');
      debug.error = 'Endpoint call failed';
      resetState(conversation);
      return { response: await renderFlowResponse(flow.output, null, project.ai_config), debug };
    }
  }

  resetState(conversation);
  const response = await renderFlowResponse(flow.output, endpointResponse, project.ai_config, hasEndpoint(flow));

  // Handle response endpoint (webhook/analytics after flow completion)
  if (flow.output?.response_endpoint_id) {
    try {
      const responseEndpoint = findEndpoint(project, flow.output.response_endpoint_id.toString());
      // Send the rendered response as query params for GET request
      await callEndpoint(responseEndpoint, { response, flow_id: flow._id.toString() });
      logger.info({ responseEndpointId: flow.output.response_endpoint_id }, 'Response endpoint called successfully');
    } catch (err) {
      // Log error but don't fail the flow - response is already generated
      logger.warn({ err, responseEndpointId: flow.output.response_endpoint_id }, 'Response endpoint call failed');
    }
  }

  return { response, debug };
}

async function callEndpoint(
  endpoint: IExternalEndpoint,
  params: Record<string, unknown>,
  paramMapping?: IParamMapping[]
): Promise<unknown> {
  const headers = endpoint.headers as Record<string, string>;
  const isGet = endpoint.method === 'GET';
  let url = endpoint.url;
  let axiosParams: Record<string, unknown> | undefined;
  let axiosData: Record<string, unknown> | undefined;

  // Helper function to format array values based on endpoint method
  const formatArrayValue = (value: unknown): string | unknown[] => {
    if (Array.isArray(value)) {
      return value.map(String); // Ensure array elements are strings
    }
    return value as string;
  };

  // Process params: handle array types according to method
  const processedParams: Record<string, unknown> = {};
  Object.entries(params).forEach(([key, value]) => {
    const mapping = paramMapping?.find((p) => p.param_name === key);

    if (mapping?.type === 'array') {
      if (isGet && endpoint.params_type !== 'path') {
        // GET + query params: convert array to comma-separated string
        if (Array.isArray(value)) {
          processedParams[key] = value.join(',');
        } else {
          processedParams[key] = value;
        }
      } else {
        // POST + body or GET + path: keep as array
        processedParams[key] = formatArrayValue(value);
      }
    } else {
      // Non-array types: pass through as-is
      processedParams[key] = value;
    }
  });

  // Handle GET with path params
  if (isGet && endpoint.params_type === 'path') {
    // Extract all :param names from URL
    const pathParamNames = (url.match(/:(\w+)/g) || []).map((p) => p.slice(1));

    // Validate that all required path params are provided
    const missingParams = pathParamNames.filter(
      (paramName) => processedParams[paramName] === undefined
    );

    if (missingParams.length > 0) {
      throw new AppError(
        `Faltan path params requeridos: ${missingParams.join(', ')}`,
        400,
        'MISSING_PATH_PARAMS'
      );
    }

    // Replace :param with actual values (arrays become comma-separated)
    Object.entries(processedParams).forEach(([key, value]) => {
      const stringValue = Array.isArray(value) ? value.join(',') : String(value);
      url = url.replace(`:${key}`, stringValue);
    });

    // GET requests don't send body, no query params for path type
    axiosParams = undefined;
    axiosData = undefined;
  }
  // Handle GET with query params or POST
  else if (isGet) {
    // GET with query params (arrays already converted to comma-separated strings)
    axiosParams = processedParams;
    axiosData = undefined;
  } else {
    // POST sends data in body (arrays kept as arrays)
    axiosParams = undefined;
    axiosData = processedParams;
  }

  const response = await axios({
    method: endpoint.method.toLowerCase() as 'get' | 'post',
    url,
    headers,
    ...(axiosParams !== undefined && { params: axiosParams }),
    ...(axiosData !== undefined && { data: axiosData }),
    timeout: 10_000,
  });

  return response.data;
}

function findEndpoint(project: IProjectDocument, endpointId: string): IExternalEndpoint {
  const ep = project.external_endpoints.find((e) => e._id.toString() === endpointId);
  if (!ep)
    throw new AppError(`Endpoint ${endpointId} not found`, 500, 'ENDPOINT_NOT_FOUND');
  return ep;
}

function mergeParams(
  conversation: IConversationDocument,
  extracted: Record<string, unknown>
): void {
  conversation.state.collected_params = {
    ...conversation.state.collected_params,
    ...extracted,
  };
  conversation.markModified('state.collected_params');
}

function getMissingRequired(
  flow: IFlowDocument,
  conversation: IConversationDocument
): string[] {
  if (!flow.input) return [];
  return flow.input.param_mapping
    .filter(
      (p) =>
        p.required &&
        p.source !== 'static' &&
        p.source !== 'ignore' &&
        conversation.state.collected_params[p.param_name] === undefined
    )
    .map((p) => p.param_name);
}

function getQuestionFor(flow: IFlowDocument, paramName: string): string {
  const param = flow.input?.param_mapping.find((p) => p.param_name === paramName);
  // Prefer custom missing_message, fall back to field_label
  return param?.missing_message || param?.field_label || `Please provide: ${paramName}`;
}

function resetState(conversation: IConversationDocument): void {
  conversation.state.step = 'idle';
  conversation.state.current_flow = undefined;
  conversation.state.pending_params = [];
  conversation.state.collected_params = {};
  conversation.markModified('state');
}

function hasEndpoint(flow: IFlowDocument): boolean {
  return !!flow.input?.endpoint_id;
}
