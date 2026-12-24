import { describe, it, expect, beforeEach } from 'vitest';
import { useProjectStore } from '../useProjectStore';
import { useSimulatorStore } from '../useSimulatorStore';
import { useToastStore } from '../useToastStore';

describe('useProjectStore', () => {
  beforeEach(() => {
    useProjectStore.getState().clearProject();
  });

  it('sets and clears project id and name', () => {
    expect(useProjectStore.getState().projectId).toBe('');
    expect(useProjectStore.getState().projectName).toBe('');

    useProjectStore.getState().setProject('proj-1', 'Demo Project');
    expect(useProjectStore.getState().projectId).toBe('proj-1');
    expect(useProjectStore.getState().projectName).toBe('Demo Project');

    useProjectStore.getState().clearProject();
    expect(useProjectStore.getState().projectId).toBe('');
    expect(useProjectStore.getState().projectName).toBe('');
  });
});

describe('useSimulatorStore', () => {
  beforeEach(() => {
    useSimulatorStore.getState().setProject('');
    useSimulatorStore.getState().setLoading(false);
  });

  it('sets project and resets messages/session', () => {
    const initialSession = useSimulatorStore.getState().sessionId;
    useSimulatorStore.getState().addMessage({ role: 'user', content: 'Hello' });
    expect(useSimulatorStore.getState().messages).toHaveLength(1);

    useSimulatorStore.getState().setProject('proj-2');
    const state = useSimulatorStore.getState();
    expect(state.projectId).toBe('proj-2');
    expect(state.messages).toHaveLength(0);
    expect(state.sessionId).not.toBe(initialSession);
  });

  it('adds messages, updates loading, and stores result', () => {
    useSimulatorStore.getState().setLoading(true);
    expect(useSimulatorStore.getState().isLoading).toBe(true);

    useSimulatorStore.getState().addMessage({ role: 'assistant', content: 'Bienvenido' });
    expect(useSimulatorStore.getState().messages[0].content).toBe('Bienvenido');
    expect(useSimulatorStore.getState().messages[0].id).toBeTruthy();

    useSimulatorStore.getState().setResult(
      { step: 'idle', collected_params: {}, pending_params: [] },
      { matched_flow_name: 'greeting' }
    );
    expect(useSimulatorStore.getState().conversationState?.step).toBe('idle');
    expect(useSimulatorStore.getState().lastDebug?.matched_flow_name).toBe('greeting');

    const prevSession = useSimulatorStore.getState().sessionId;
    useSimulatorStore.getState().resetSession();
    expect(useSimulatorStore.getState().messages).toHaveLength(0);
    expect(useSimulatorStore.getState().sessionId).not.toBe(prevSession);
  });
});

describe('useToastStore', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] });
  });

  it('adds and removes toasts', () => {
    useToastStore.getState().add('Guardado', 'success');
    useToastStore.getState().add('Error');

    const toasts = useToastStore.getState().toasts;
    expect(toasts).toHaveLength(2);
    expect(toasts[0].message).toBe('Guardado');
    expect(toasts[0].type).toBe('success');
    expect(toasts[1].type).toBe('info');

    useToastStore.getState().remove(toasts[0].id);
    expect(useToastStore.getState().toasts).toHaveLength(1);
    expect(useToastStore.getState().toasts[0].message).toBe('Error');
  });
});
