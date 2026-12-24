// ─── Project ──────────────────────────────────────────────────────────────────

export interface AiConfig {
  api_key: string;
  base_url?: string;
  model: string;
  temperature: number;
  same_model_for_all: boolean;
  generator_model?: string;
}

export interface EndpointField {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
}

export interface ExternalEndpoint {
  _id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST';
  category?: 'request' | 'response';
  params_type?: 'query' | 'path';
  headers: Record<string, string>;
  fields: EndpointField[];
}

export interface Greeting {
  type: 'static' | 'ai';
  message?: string;
  prompt?: string;
}

export interface Project {
  _id: string;
  name: string;
  ai_config: AiConfig;
  external_endpoints: ExternalEndpoint[];
  greeting: Greeting;
  default_endpoint_id?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Flow ─────────────────────────────────────────────────────────────────────

export type ParamSource = 'user_input' | 'static' | 'context' | 'ignore';

export interface ParamMapping {
  param_name: string;
  field_label: string;
  required: boolean;
  type: 'string' | 'number' | 'boolean' | 'array';
  source: ParamSource;
  static_value?: string;
  missing_message?: string;
}

export interface FlowInput {
  endpoint_id: string;
  param_mapping: ParamMapping[];
}

export interface FlowOutput {
  response_mode: 'static' | 'ai';
  success_template: string;
  empty_template: string;
  error_template: string;
  success_prompt: string;
  empty_prompt: string;
  response_endpoint_id?: string;
}

export interface Flow {
  _id: string;
  project_id: string;
  name: string;
  description: string;
  trigger_prompt: string;
  priority: number;
  active: boolean;
  input?: FlowInput;
  output: FlowOutput;
  createdAt: string;
  updatedAt: string;
}

// ─── Conversation ─────────────────────────────────────────────────────────────

export type ConversationStep = 'idle' | 'collecting_params';

export interface ConversationState {
  current_flow?: string;
  step: ConversationStep;
  collected_params: Record<string, unknown>;
  pending_params: string[];
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface ChatDebug {
  matched_flow_id?: string;
  matched_flow_name?: string;
  trigger_prompt_used?: string;
  extracted_params?: Record<string, unknown>;
  endpoint_response?: unknown;
  error?: string;
}

export interface ChatResponse {
  response: string;
  session_id: string;
  state: ConversationState;
  debug: ChatDebug;
}
