import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IMessageReclassification {
  original_flow_id?: unknown;
  corrected_flow_id: string;
  corrected_at: Date;
}

export interface IMessageMetadata {
  matched_flow_id?: mongoose.Types.ObjectId;
  matched_flow_name?: string;
  extracted_params?: Record<string, unknown>;
  endpoint_response?: unknown;
  error?: string;
  reclassification?: IMessageReclassification;
}

export interface IMessage {
  conversation_id: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  metadata?: IMessageMetadata;
}

export interface IMessageDocument extends IMessage, Document {}

const MessageSchema = new Schema<IMessageDocument>(
  {
    conversation_id: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

MessageSchema.index({ conversation_id: 1, createdAt: 1 });

export const Message: Model<IMessageDocument> = mongoose.model<IMessageDocument>(
  'Message',
  MessageSchema
);
