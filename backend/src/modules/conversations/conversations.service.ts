import { FilterQuery } from 'mongoose';
import { Conversation, IConversationDocument } from '../../models/Conversation';
import { Message } from '../../models/Message';
import { AppError } from '../../shared/errors/AppError';

export interface ConversationFilters {
  from?: Date;
  to?: Date;
  flowId?: string;
}

export async function listConversations(projectId: string, filters: ConversationFilters = {}) {
  const query: FilterQuery<IConversationDocument> = { project_id: projectId };

  if (filters.from || filters.to) {
    const dateFilter: Record<string, Date> = {};
    if (filters.from) dateFilter.$gte = filters.from;
    if (filters.to) dateFilter.$lte = filters.to;
    query.createdAt = dateFilter as unknown as Date;
  }

  if (filters.flowId) {
    const convIds = await Message.distinct('conversation_id', {
      'metadata.matched_flow_id': filters.flowId,
    });
    query._id = { $in: convIds };
  }

  return Conversation.find(query).sort({ updatedAt: -1 }).limit(100);
}

export async function getMessages(projectId: string, sessionId: string) {
  const conversation = await Conversation.findOne({
    project_id: projectId,
    session_id: sessionId,
  });
  if (!conversation) throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');

  const messages = await Message.find({ conversation_id: conversation._id }).sort({
    createdAt: 1,
  });

  return { conversation, messages };
}

export async function resetConversation(projectId: string, sessionId: string) {
  const conversation = await Conversation.findOne({
    project_id: projectId,
    session_id: sessionId,
  });
  if (!conversation) throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');

  await Message.deleteMany({ conversation_id: conversation._id });
  await Conversation.findByIdAndDelete(conversation._id);
}

// ─── Phase 3: Reclassification ────────────────────────────────────────────────

export async function reclassifyMessage(
  projectId: string,
  sessionId: string,
  messageId: string,
  correctedFlowId: string
) {
  const conversation = await Conversation.findOne({
    project_id: projectId,
    session_id: sessionId,
  });
  if (!conversation) throw new AppError('Conversation not found', 404, 'CONVERSATION_NOT_FOUND');

  const message = await Message.findOne({
    _id: messageId,
    conversation_id: conversation._id,
  });
  if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

  const currentMeta = (message.metadata as Record<string, unknown>) ?? {};
  message.metadata = {
    ...currentMeta,
    reclassification: {
      original_flow_id: currentMeta.matched_flow_id,
      corrected_flow_id: correctedFlowId,
      corrected_at: new Date(),
    },
  };
  message.markModified('metadata');
  await message.save();

  return message;
}
