import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { ChatMessage, ChatDebug, ConversationState } from '../types';

interface SimulatorState {
  projectId: string;
  sessionId: string;
  messages: ChatMessage[];
  conversationState: ConversationState | null;
  lastDebug: ChatDebug | null;
  isLoading: boolean;

  setProject: (projectId: string) => void;
  resetSession: () => void;
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  setLoading: (loading: boolean) => void;
  setResult: (state: ConversationState, debug: ChatDebug) => void;
}

function newSessionId(): string {
  return crypto.randomUUID();
}

export const useSimulatorStore = create<SimulatorState>()(
  devtools(
    (set) => ({
      projectId: '',
      sessionId: newSessionId(),
      messages: [],
      conversationState: null,
      lastDebug: null,
      isLoading: false,

      setProject: (projectId) =>
        set({ projectId, messages: [], conversationState: null, lastDebug: null, sessionId: newSessionId() }, false, 'simulator/setProject'),

      resetSession: () =>
        set(
          { sessionId: newSessionId(), messages: [], conversationState: null, lastDebug: null },
          false,
          'simulator/resetSession'
        ),

      addMessage: (msg) =>
        set(
          (s) => ({
            messages: [
              ...s.messages,
              { ...msg, id: crypto.randomUUID(), timestamp: new Date() },
            ],
          }),
          false,
          'simulator/addMessage'
        ),

      setLoading: (isLoading) => set({ isLoading }, false, 'simulator/setLoading'),

      setResult: (conversationState, lastDebug) =>
        set({ conversationState, lastDebug }, false, 'simulator/setResult'),
    }),
    { name: 'SimulatorStore' }
  )
);
