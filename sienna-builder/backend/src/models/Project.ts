import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IEndpointField {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
}

export interface IExternalEndpoint {
  _id: mongoose.Types.ObjectId;
  name: string;
  url: string;
  method: 'GET' | 'POST';
  category?: 'request' | 'response';
  params_type?: 'query' | 'path';
  headers: Record<string, string>;
  fields: IEndpointField[];
}

export interface IAiConfig {
  api_key: string;
  base_url?: string;
  model: string;
  temperature: number;
  same_model_for_all: boolean;
  generator_model?: string;
}

export interface IGreeting {
  type: 'static' | 'ai';
  message?: string;
  prompt?: string;
}

export type ProjectMode = 'flows' | 'agent';

export interface IProject {
  name: string;
  mode: ProjectMode;
  ai_config: IAiConfig;
  external_endpoints: IExternalEndpoint[];
  greeting: IGreeting;
  default_endpoint_id?: string;
}

export interface IProjectDocument extends IProject, Document {}

const EndpointFieldSchema = new Schema<IEndpointField>(
  {
    name: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: ['string', 'number', 'boolean'], default: 'string' },
    required: { type: Boolean, default: false },
  },
  { _id: false }
);

const ExternalEndpointSchema = new Schema<IExternalEndpoint>({
  name: { type: String, required: true },
  url: { type: String, required: true },
  method: { type: String, enum: ['GET', 'POST'], default: 'GET' },
  category: { type: String, enum: ['request', 'response'], default: 'request' },
  params_type: { type: String, enum: ['query', 'path'] },
  headers: { type: Schema.Types.Mixed, default: {} },
  fields: { type: [EndpointFieldSchema], default: [] },
});

const AiConfigSchema = new Schema<IAiConfig>(
  {
    api_key: { type: String, required: true },
    base_url: { type: String },
    model: { type: String, required: true },
    temperature: { type: Number, default: 0.7, min: 0, max: 2 },
    same_model_for_all: { type: Boolean, default: true },
    generator_model: { type: String },
  },
  { _id: false }
);

const GreetingSchema = new Schema<IGreeting>(
  {
    type: { type: String, enum: ['static', 'ai'], default: 'static' },
    message: { type: String },
    prompt: { type: String },
  },
  { _id: false }
);

const ProjectSchema = new Schema<IProjectDocument>(
  {
    name: { type: String, required: true, trim: true },
    mode: { type: String, enum: ['flows', 'agent'], default: 'flows' },
    ai_config: { type: AiConfigSchema, required: true },
    external_endpoints: { type: [ExternalEndpointSchema], default: [] },
    greeting: {
      type: GreetingSchema,
      default: { type: 'static', message: '¡Hola! ¿En qué puedo ayudarte?' },
    },
    default_endpoint_id: { type: String },
  },
  { timestamps: true }
);

export const Project: Model<IProjectDocument> = mongoose.model<IProjectDocument>(
  'Project',
  ProjectSchema
);
