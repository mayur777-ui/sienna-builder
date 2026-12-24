import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, User, ChevronDown, ChevronUp, Tag } from 'lucide-react';
import { useApiGet, useApiSend } from '../../api/config/customHooks';
import { conversationsApi, MessageDoc } from '../../api/urls/conversations';
import { flowsApi } from '../../api/urls/flows';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Flow } from '../../types';
import { cn } from '../../lib/utils/cn';

export function ConversationDetail() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { projectId } = useProjectStore();
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.add);

  const [expandedMsg, setExpandedMsg] = useState<string | null>(null);
  const [reclassifyMsg, setReclassifyMsg] = useState<string | null>(null);
  const [selectedFlowForReclassify, setSelectedFlowForReclassify] = useState('');

  const { data, isPending } = useApiGet(
    ['conversation-messages', projectId, sessionId],
    () => conversationsApi.getMessages(projectId, sessionId!),
    { enabled: !!projectId && !!sessionId }
  );

  const { data: flows = [] } = useApiGet(
    ['flows', projectId],
    () => flowsApi.list(projectId),
    { enabled: !!projectId }
  );

  const { mutate: reclassify, isPending: reclassifying } = useApiSend(
    ({ messageId, flowId }: { messageId: string; flowId: string }) =>
      conversationsApi.reclassify(projectId, sessionId!, messageId, flowId),
    [['conversation-messages', projectId, sessionId]],
    {},
    () => {
      setReclassifyMsg(null);
      addToast('Reclasificación guardada', 'success');
    }
  );

  if (!projectId || !sessionId) return null;

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/logs')}
          className="p-1.5 rounded-md text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition-colors"
          aria-label="Volver a logs"
        >
          <ArrowLeft size={16} />
        </button>
        <h1 className="text-xl font-semibold text-slate-100">Detalle de conversación</h1>
      </div>

      {data?.conversation && (
        <div className="flex gap-3 flex-wrap">
          <Badge variant="ghost">
            <span className="font-mono">{data.conversation.session_id}</span>
          </Badge>
          <Badge variant={data.conversation.state?.step === 'idle' ? 'success' : 'warning'}>
            {data.conversation.state?.step}
          </Badge>
        </div>
      )}

      {isPending && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-800 animate-pulse" />
          ))}
        </div>
      )}

      {!isPending && data?.messages && (
        <div className="space-y-3">
          {data.messages.map((msg: MessageDoc) => {
            const isUser = msg.role === 'user';
            const meta = msg.metadata as Record<string, unknown> | undefined;
            const hasDebug = meta && Object.keys(meta).some(k => !k.startsWith('_'));
            const isExpanded = expandedMsg === msg._id;
            const isReclassifying = reclassifyMsg === msg._id;

            return (
              <div key={msg._id} className="animate-fade-in">
                <div className={cn('flex items-start gap-2', isUser && 'flex-row-reverse')}>
                  <div className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5',
                    isUser ? 'bg-blue-600' : 'bg-slate-700'
                  )}>
                    {isUser ? <User size={13} /> : <Bot size={13} />}
                  </div>

                  <div className={cn(
                    'max-w-[75%] rounded-2xl px-4 py-2.5',
                    isUser ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-slate-700 text-slate-100 rounded-tl-sm'
                  )}>
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                    <p className={cn('text-xs mt-1', isUser ? 'text-blue-200' : 'text-slate-400')}>
                      {new Date(msg.createdAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>

                {/* Assistant message actions */}
                {!isUser && (
                  <div className="ml-9 mt-1 flex items-center gap-2">
                    {hasDebug && (
                      <button
                        onClick={() => setExpandedMsg(isExpanded ? null : msg._id)}
                        className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 transition-colors"
                      >
                        {isExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                        debug
                      </button>
                    )}

                    {/* Reclassify (Phase 3) */}
                    {typeof meta?.matched_flow_id === 'string' && meta.matched_flow_id.length > 0 && (
                      <button
                        onClick={() => {
                          setReclassifyMsg(isReclassifying ? null : msg._id);
                          // Clear any selection leaked from another message's panel.
                          if (!isReclassifying) setSelectedFlowForReclassify('');
                        }}
                        className="text-xs text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors"
                      >
                        <Tag size={11} />
                        reclasificar
                      </button>
                    )}
                  </div>
                )}

                {/* Debug panel */}
                {isExpanded && hasDebug && (
                  <div className="ml-9 mt-2 rounded-lg bg-slate-900 border border-slate-700 p-3 text-xs">
                    {typeof meta?.matched_flow_name === 'string' && meta.matched_flow_name.length > 0 && (
                      <p className="text-slate-300 mb-1">
                        Flujo: <span className="text-blue-400">{String(meta.matched_flow_name)}</span>
                      </p>
                    )}
                    {meta?.extracted_params != null && (
                      <div className="mb-1">
                        <p className="text-slate-400 mb-0.5">Params extraídos:</p>
                        <pre className="text-green-300">{JSON.stringify(meta.extracted_params, null, 2)}</pre>
                      </div>
                    )}
                    {meta?.endpoint_response != null && (
                      <div>
                        <p className="text-slate-400 mb-0.5">Respuesta endpoint:</p>
                        <pre className="text-slate-300 max-h-32 overflow-y-auto">
                          {JSON.stringify(meta.endpoint_response, null, 2)}
                        </pre>
                      </div>
                    )}
                    {meta?.reclassification != null && typeof meta.reclassification === 'object' && (
                      <div className="mt-2 pt-2 border-t border-slate-700 text-amber-400">
                        Reclasificado →{' '}
                        {String((meta.reclassification as Record<string, unknown>).corrected_flow_id)}
                      </div>
                    )}
                  </div>
                )}

                {/* Reclassify panel */}
                {isReclassifying && (
                  <div className="ml-9 mt-2 flex items-center gap-2">
                    <Select
                      value={selectedFlowForReclassify}
                      onChange={(e) => setSelectedFlowForReclassify(e.target.value)}
                      className="text-xs py-1.5 flex-1"
                    >
                      <option value="">Seleccionar flujo correcto...</option>
                      {(flows as Flow[]).map((f) => (
                        <option key={f._id} value={f._id}>{f.name}</option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      loading={reclassifying}
                      disabled={!selectedFlowForReclassify}
                      onClick={() =>
                        reclassify({ messageId: msg._id, flowId: selectedFlowForReclassify })
                      }
                    >
                      Guardar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setReclassifyMsg(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

