import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Clock, Filter } from 'lucide-react';
import { useApiGet } from '../../api/config/customHooks';
import { conversationsApi } from '../../api/urls/conversations';
import { flowsApi } from '../../api/urls/flows';
import { useProjectStore } from '../../store/useProjectStore';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Flow } from '../../types';

export function Logs() {
  const { projectId } = useProjectStore();
  const navigate = useNavigate();

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [flowId, setFlowId] = useState('');

  const { data: conversations = [], isPending } = useApiGet(
    ['conversations', projectId, from, to, flowId],
    () =>
      conversationsApi.list(projectId, {
        from: from || undefined,
        to: to || undefined,
        flowId: flowId || undefined,
      }),
    { enabled: !!projectId }
  );

  const { data: flows = [] } = useApiGet(
    ['flows', projectId],
    () => flowsApi.list(projectId),
    { enabled: !!projectId }
  );

  if (!projectId) return <p className="p-6 text-slate-400">Selecciona un proyecto primero.</p>;

  return (
    <div className="p-6 space-y-5">
      <h1 className="text-xl font-semibold text-slate-100">Logs de conversaciones</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 p-4 bg-slate-800 rounded-xl border border-slate-700">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Filter size={13} />
          Filtros:
        </div>
        <div>
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="text-xs py-1.5"
          />
        </div>
        <div>
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="text-xs py-1.5"
          />
        </div>
        <div className="min-w-[180px]">
          <Select
            value={flowId}
            onChange={(e) => setFlowId(e.target.value)}
            className="text-xs py-1.5"
          >
            <option value="">Todos los flujos</option>
            {(flows as Flow[]).map((f) => (
              <option key={f._id} value={f._id}>
                {f.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {isPending && (
        <ul className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <li key={i} className="h-14 rounded-xl bg-slate-800 animate-pulse" />
          ))}
        </ul>
      )}

      {!isPending && conversations.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
          <FileText size={40} strokeWidth={1.5} />
          <p className="text-sm">Sin conversaciones con los filtros actuales</p>
        </div>
      )}

      {!isPending && conversations.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {conversations.map((conv) => (
            <li
              key={conv._id}
              onClick={() => navigate(`/logs/${conv.session_id}`)}
              className="flex items-center justify-between rounded-xl border border-slate-700
                         bg-slate-800 px-4 py-3 cursor-pointer hover:shadow-md hover:border-slate-600
                         transition-all"
            >
              <div className="flex items-center gap-3">
                <Clock size={14} className="text-slate-400 flex-shrink-0" />
                <div>
                  <p className="text-sm font-mono text-slate-200">{conv.session_id}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(conv.updatedAt).toLocaleString('es')}
                  </p>
                </div>
              </div>
              <Badge variant={conv.state?.step === 'idle' ? 'ghost' : 'warning'}>
                {conv.state?.step ?? 'idle'}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

