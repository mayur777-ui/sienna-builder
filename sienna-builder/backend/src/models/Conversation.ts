import mongoose, { Document, Model, Schema } from 'mongoose';

export type ConversationStep = 'idle' | 'collecting_params';

export interface IConversationState {
  current_flow?: mongoose.Types.ObjectId;
  step: ConversationStep;
  collected_params: Record<string, unknown>;
  pending_params: string[];
}

export interface IConversation {
  project_id: mongoose.Types.ObjectId;
  session_id: string;
  state: IConversationState;
}

export interface IConversationDocument extends IConversation, Document {}

const ConversationStateSchema = new Schema<IConversationState>(
  {
    current_flow: { type: Schema.Types.ObjectId, ref: 'Flow' },
    step: {
      type: String,
      enum: ['idle', 'collecting_params'],
      default: 'idle',
    },
    collected_params: { type: Schema.Types.Mixed, default: {} },
    pending_params: { type: [String], default: [] },
  },
  { _id: false }
);

const ConversationSchema = new Schema<IConversationDocument>(
  {
    project_id: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    session_id: { type: String, required: true },
    state: { type: ConversationStateSchema, default: {} },
  },
  { timestamps: true }
);

ConversationSchema.index({ project_id: 1, session_id: 1 }, { unique: true });

export const Conversation: Model<IConversationDocument> =
  mongoose.model<IConversationDocument>('Conversation', ConversationSchema);
