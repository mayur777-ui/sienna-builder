import { useState } from 'react';
import { RotateCcw, Zap, Circle, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '../../lib/utils/cn';
import { ConversationState, ChatDebug } from '../../types';

interface DebugPanelProps {
  sessionId: string;
  projectName: string;
  state: ConversationState | null;
  debug: ChatDebug | null;
  onReset: () => void;
}

export function DebugPanel({
  sessionId,
  projectName,
  state,
  debug,
  onReset,
}: DebugPanelProps) {
  const [showPrompt, setShowPrompt] = useState(false);

  const activeFlowName = debug?.matched_flow_name ?? null;
  const triggerPromptUsed = debug?.trigger_prompt_used ?? null;
  const step = state?.step ?? 'idle';
  const collectedParams = state?.collected_params ?? {};
  const pendingParams = state?.pending_params ?? [];

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4 text-sm">
      {/* Session */}
      <Section title="Sesión">
        <div className="flex items-center justify-between gap-2">
          <code className="text-xs text-text bg-bg px-2 py-1 rounded font-mono truncate flex-1 border border-border">
            {sessionId}
          </code>
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs text-text-muted-2 hover:text-text transition-colors duration-200 flex-shrink-0"
            aria-label="Nueva sesión"
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </div>
        {projectName && (
          <p className="text-xs text-text-faint mt-1">
            Proyecto: <span className="text-text-muted-2">{projectName}</span>
          </p>
        )}
      </Section>

      {/* Active flow */}
      <Section title="Flujo activo">
        {activeFlowName ? (
          <span className="inline-flex items-center gap-1.5 bg-accent/20 text-accent border border-accent-55 rounded-full px-3 py-1 text-xs font-medium">
            <Zap size={11} />
            {activeFlowName}
          </span>
        ) : (
          <span className="text-text-faint text-xs">Sin flujo activo</span>
        )}
      </Section>

      {/* State */}
      <Section title="Estado">
        <StepBadge step={step} />
        {pendingParams.length > 0 && (
          <div className="mt-2">
            <p className="text-xs text-text-muted-2 mb-1">Parámetros pendientes:</p>
            <div className="flex flex-wrap gap-1">
              {pendingParams.map((p) => (
                <span
                  key={p}
                  className="text-xs bg-amber-900/40 text-amber-300 border border-amber-700/50 rounded px-2 py-0.5"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        )}
      </Section>

      {/* Collected params */}
      <Section title="Parámetros extraídos">
        {Object.keys(collectedParams).length > 0 ? (
          <table className="w-full text-xs">
            <tbody>
              {Object.entries(collectedParams).map(([k, v]) => (
                <tr key={k} className="border-b border-border-soft last:border-0">
                  <td className="py-1 pr-3 text-text-muted-2 font-mono">{k}</td>
                  <td className="py-1 text-text font-medium">{String(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <span className="text-text-faint text-xs">Ninguno aún</span>
        )}
      </Section>

      {/* Endpoint response */}
      <Section title="Respuesta del endpoint">
        {debug?.endpoint_response !== undefined && debug.endpoint_response !== null ? (
          <pre className="text-xs bg-bg rounded p-3 overflow-x-auto text-success max-h-48 overflow-y-auto border border-border">
            {JSON.stringify(debug.endpoint_response, null, 2)}
          </pre>
        ) : debug?.error ? (
          <p className="text-xs text-red-400">{debug.error}</p>
        ) : (
          <span className="text-text-faint text-xs">Sin datos</span>
        )}
      </Section>

      {/* Prompt usado (debug) */}
      {triggerPromptUsed && (
        <Section title="Prompt usado">
          <button
            onClick={() => setShowPrompt((s) => !s)}
            className="flex items-center gap-1 text-xs text-text-muted-2 hover:text-text transition-colors duration-200"
          >
            {showPrompt ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            {showPrompt ? 'Ocultar' : 'Mostrar trigger condition'}
          </button>
          {showPrompt && (
            <pre className="mt-2 text-xs bg-bg rounded p-3 overflow-x-auto text-text-muted-2 max-h-48 overflow-y-auto whitespace-pre-wrap border border-border">
              {triggerPromptUsed}
            </pre>
          )}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="ds-sec-label text-xs mb-2">{title}</p>
      {children}
    </div>
  );
}

function StepBadge({ step }: { step: string }) {
  const map: Record<string, { label: string; color: string }> = {
    idle: { label: 'Inactivo', color: 'text-text-muted-2' },
    collecting_params: { label: 'Recolectando parámetros', color: 'text-amber-300' },
  };
  const config = map[step] ?? { label: step, color: 'text-text-muted-2' };

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', config.color)}>
      <Circle size={8} fill="currentColor" />
      {config.label}
    </span>
  );
}
