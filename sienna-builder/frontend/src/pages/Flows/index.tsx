import { useNavigate } from 'react-router-dom';
import {
  Plus, ChevronUp, ChevronDown, Edit2, Trash2, Layers,
  ToggleLeft, ToggleRight, Copy, Zap,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useApiGet, useApiSend } from '../../api/config/customHooks';
import { flowsApi } from '../../api/urls/flows';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { Flow } from '../../types';
import { useState } from 'react';
import { cn } from '../../lib/utils/cn';

interface FlowStat {
  flow_id: string;
  activations: number;
  errors: number;
  success_rate: number;
}

export function FlowsList() {
  const { projectId } = useProjectStore();
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.add);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const { data: flows = [], isPending } = useApiGet(
    ['flows', projectId],
    () => flowsApi.list(projectId),
    { enabled: !!projectId }
  );

  const { data: stats = [] } = useApiGet(
    ['flows-stats', projectId],
    () => flowsApi.stats(projectId),
    { enabled: !!projectId }
  );

  const statsMap = new Map(
    (stats as FlowStat[]).map((s) => [s.flow_id, s])
  );

  const { mutate: toggleFlow } = useApiSend(
    (id: string) => flowsApi.toggle(projectId, id),
    [['flows', projectId]],
    {},
    () => addToast('Estado actualizado', 'success')
  );

  const { mutate: deleteFlow } = useApiSend(
    (id: string) => flowsApi.delete(projectId, id),
    [['flows', projectId]],
    {},
    () => { setConfirmDelete(null); addToast('Flujo eliminado', 'success'); }
  );

  const { mutate: reorder } = useApiSend(
    (ids: string[]) => flowsApi.reorder(projectId, ids),
    [['flows', projectId]]
  );

  const { mutate: duplicate } = useApiSend(
    (id: string) => flowsApi.duplicate(projectId, id),
    [['flows', projectId]],
    {},
    () => addToast('Flujo duplicado', 'success')
  );

  const moveUp = (idx: number) => {
    if (idx === 0) return;
    const newOrder = [...(flows as Flow[])];
    [newOrder[idx - 1], newOrder[idx]] = [newOrder[idx], newOrder[idx - 1]];
    reorder(newOrder.map((f) => f._id));
  };

  const moveDown = (idx: number) => {
    if (idx === (flows as Flow[]).length - 1) return;
    const newOrder = [...(flows as Flow[])];
    [newOrder[idx], newOrder[idx + 1]] = [newOrder[idx + 1], newOrder[idx]];
    reorder(newOrder.map((f) => f._id));
  };

  if (!projectId) return <p className="p-6 text-text-muted">Selecciona un proyecto primero.</p>;

  return (
    <div className="p-6 space-y-5">
      {/* Header with editorial style */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-1 h-8 bg-accent" />
            <span className="ds-sec-label text-xs">— Automation</span>
          </div>
          <h1 className="ds-display text-h2">Flujos</h1>
        </div>
        <Button onClick={() => navigate('/flows/new')} size="sm">
          <Plus size={14} />
          Nuevo flujo
        </Button>
      </div>

      {isPending && (
        <ul className="space-y-2">
          {[1, 2, 3].map((i) => <li key={i} className="h-16 rounded-xl bg-surface animate-pulse" />)}
        </ul>
      )}

      {!isPending && (flows as Flow[]).length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-text-muted">
          <Layers size={40} strokeWidth={1.5} />
          <p className="text-sm font-medium text-text">Sin flujos configurados</p>
          <button onClick={() => navigate('/flows/new')} className="text-sm text-accent hover:text-accent-55 transition-colors duration-200">
            Crear el primero
          </button>
        </div>
      )}

      {!isPending && (flows as Flow[]).length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {(flows as Flow[]).map((flow, idx) => {
            const stat = statsMap.get(flow._id);

            return (
              <li
                key={flow._id}
                className={cn(
                  'flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-200',
                  'bg-surface border-border hover:border-accent-55'
                )}
              >
                {/* Priority controls */}
                <div className="flex flex-col">
                  <button
                    onClick={() => moveUp(idx)}
                    disabled={idx === 0}
                    className="p-0.5 text-text-faint hover:text-text-muted-2 disabled:opacity-20 transition-colors duration-200"
                    aria-label="Subir prioridad"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    onClick={() => moveDown(idx)}
                    disabled={idx === (flows as Flow[]).length - 1}
                    className="p-0.5 text-text-faint hover:text-text-muted-2 disabled:opacity-20 transition-colors duration-200"
                    aria-label="Bajar prioridad"
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-text truncate">{flow.name}</p>
                    <Badge variant={flow.active ? 'success' : 'ghost'}>
                      {flow.active ? 'activo' : 'inactivo'}
                    </Badge>
                    {stat && stat.activations > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs text-text-muted-2">
                        <Zap size={10} className="text-accent" />
                        {stat.activations} usos · {stat.success_rate}% éxito
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-faint truncate mt-0.5">{flow.description}</p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleFlow(flow._id)}
                    className="p-1.5 rounded-md text-text-muted-2 hover:bg-bg hover:text-text transition-colors duration-200"
                    aria-label={`${flow.active ? 'Desactivar' : 'Activar'} ${flow.name}`}
                  >
                    {flow.active
                      ? <ToggleRight size={16} className="text-success" />
                      : <ToggleLeft size={16} />}
                  </button>

                  <button
                    onClick={() => navigate(`/flows/${flow._id}`)}
                    className="p-1.5 rounded-md text-text-muted-2 hover:bg-bg hover:text-text transition-colors duration-200"
                    aria-label={`Editar ${flow.name}`}
                  >
                    <Edit2 size={14} />
                  </button>

                  <button
                    onClick={() => duplicate(flow._id)}
                    className="p-1.5 rounded-md text-text-muted-2 hover:bg-bg hover:text-text transition-colors duration-200"
                    aria-label={`Duplicar ${flow.name}`}
                  >
                    <Copy size={14} />
                  </button>

                  {confirmDelete === flow._id ? (
                    <div className="flex items-center gap-2 ml-1">
                      <span className="text-xs text-text-muted-2">¿Eliminar?</span>
                      <button
                        onClick={() => deleteFlow(flow._id)}
                        className="text-xs text-red-400 font-medium hover:underline"
                      >
                        Sí
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="text-xs text-text-faint hover:underline"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(flow._id)}
                      className="p-1.5 rounded-md text-text-muted-2 hover:bg-red-900/20 hover:text-red-400 transition-colors duration-200"
                      aria-label={`Eliminar ${flow.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
