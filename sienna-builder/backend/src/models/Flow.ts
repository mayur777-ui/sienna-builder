import mongoose, { Document, Model, Schema } from 'mongoose';

export type ParamSource = 'user_input' | 'static' | 'context' | 'ignore';

export interface IParamMapping {
  param_name: string;
  field_label: string;
  required: boolean;
  type: 'string' | 'number' | 'boolean' | 'array';
  source: ParamSource;
  static_value?: string;
  missing_message?: string;
}

export interface IFlowInput {
  endpoint_id: mongoose.Types.ObjectId;
  param_mapping: IParamMapping[];
}

export interface IFlowOutput {
  response_mode: 'static' | 'ai';
  success_template: string;
  empty_template: string;
  error_template: string;
  /** Mustache prompt rendered with endpoint data, then sent to the LLM (mode = 'ai'). */
  success_prompt: string;
  empty_prompt: string;
  /** Optional: GET endpoint to call after flow completion for webhooks/analytics */
  response_endpoint_id?: mongoose.Types.ObjectId;
}

export interface IFlow {
  project_id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  trigger_prompt: string;
  priority: number;
  active: boolean;
  input?: IFlowInput;
  output: IFlowOutput;
}

export interface IFlowDocument extends IFlow, Document {}

const ParamMappingSchema = new Schema<IParamMapping>(
  {
    param_name: { type: String, required: true },
    field_label: { type: String, required: true },
    required: { type: Boolean, default: true },
    type: { type: String, enum: ['string', 'number', 'boolean', 'array'], default: 'string' },
    source: {
      type: String,
      enum: ['user_input', 'static', 'context', 'ignore'],
      default: 'user_input',
    },
    static_value: { type: String },
    missing_message: { type: String },
  },
  { _id: false }
);

const FlowInputSchema = new Schema<IFlowInput>(
  {
    endpoint_id: { type: Schema.Types.ObjectId, required: true },
    param_mapping: { type: [ParamMappingSchema], default: [] },
  },
  { _id: false }
);

const FlowOutputSchema = new Schema<IFlowOutput>(
  {
    response_mode: { type: String, enum: ['static', 'ai'], default: 'static' },
    success_template: { type: String, default: '{{result}}' },
    empty_template: { type: String, default: 'No encontré resultados para tu búsqueda.' },
    error_template: { type: String, default: 'Ocurrió un error al procesar tu solicitud.' },
    success_prompt: { type: String, default: '' },
    empty_prompt: { type: String, default: '' },
    response_endpoint_id: { type: Schema.Types.ObjectId },
  },
  { _id: false }
);

const FlowSchema = new Schema<IFlowDocument>(
  {
    project_id: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    // Optional so the wizard can create a flow on step 1 (Info) before the
    // trigger is written on step 2. Empty until the user generates/edits it.
    trigger_prompt: { type: String, default: '' },
    priority: { type: Number, default: 0, index: true },
    active: { type: Boolean, default: true },
    input: { type: FlowInputSchema },
    output: { type: FlowOutputSchema, default: {} },
  },
  { timestamps: true }
);

FlowSchema.index({ project_id: 1, priority: 1 });

export const Flow: Model<IFlowDocument> = mongoose.model<IFlowDocument>('Flow', FlowSchema);
