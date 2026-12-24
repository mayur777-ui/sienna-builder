import { useNavigate } from 'react-router-dom';
import {
  MessageSquare, TrendingUp, Zap, Clock, Bot, ChevronRight, AlertTriangle, Layers, Link2,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { useApiGet } from '../../api/config/customHooks';
import { analyticsApi, DashboardData } from '../../api/urls/analytics';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/utils/cn';

export function Dashboard() {
  const { projectId } = useProjectStore();
  const navigate = useNavigate();

  const { data: metrics, isPending } = useApiGet(
    ['dashboard', projectId],
    () => analyticsApi.dashboard(projectId),
    { enabled: !!projectId }
  );

  const { data: suggestions = [] } = useApiGet(
    ['suggestions', projectId],
    () => analyticsApi.suggestions(projectId),
    { enabled: !!projectId }
  );

  if (!projectId) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-text-muted">
        <Bot size={48} strokeWidth={1.5} />
        <div className="text-center">
          <p className="text-lg font-medium text-text-strong">Ningún proyecto seleccionado</p>
          <p className="text-sm mt-1">Selecciona un proyecto en el sidebar o crea uno nuevo.</p>
        </div>
        <Button onClick={() => navigate('/config')}>Crear proyecto</Button>
      </div>
    );
  }

  const m = metrics as DashboardData | undefined;

  return (
    <div className="p-6 space-y-6">
      {/* Header with editorial accent bar */}
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <div className="w-1 h-8 bg-accent" />
          <span className="ds-sec-label">— Overview</span>
        </div>
        <h1 className="ds-display text-h2">Dashboard</h1>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={<MessageSquare size={20} className="text-accent" />}
          label="Conversaciones"
          value={isPending ? '–' : m?.total_conversations ?? 0}
          sub="total"
        />
        <MetricCard
          icon={<TrendingUp size={20} className="text-success" />}
          label="Hoy"
          value={isPending ? '–' : m?.today_conversations ?? 0}
          sub="conversaciones"
        />
        <MetricCard
          icon={<Layers size={20} className="text-accent" />}
          label="Flujos activos"
          value={isPending ? '–' : m?.active_flows ?? 0}
          sub="configurados"
        />
        <MetricCard
          icon={<Zap size={20} className="text-text-muted-2" />}
          label="Flujo más activo"
          value={isPending ? '–' : m?.most_active_flow?.name ?? 'Ninguno'}
          sub={m?.most_active_flow ? `${m.most_active_flow.count} usos` : ''}
          isText
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent conversations */}
        <section className="ds-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="space-y-1">
              <span className="ds-sec-label text-xs">— Activity</span>
              <h2 className="ds-display text-sm">Últimas conversaciones</h2>
            </div>
            <button
              onClick={() => navigate('/logs')}
              className="text-xs text-accent hover:text-accent-55 transition-colors duration-200 flex items-center gap-1"
            >
              Ver todos <ChevronRight size={12} />
            </button>
          </div>

          {!m?.recent_conversations?.length ? (
            <p className="text-sm text-text-muted py-4 text-center">Sin conversaciones aún</p>
          ) : (
            <ul className="space-y-2">
              {m.recent_conversations.map((c) => (
                <li
                  key={c._id}
                  onClick={() => navigate(`/logs/${c.session_id}`)}
                  className="flex items-center justify-between rounded-lg px-3 py-2
                             hover:bg-bg cursor-pointer transition-colors duration-200 border border-transparent hover:border-border"
                >
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-text-faint" />
                    <span className="text-sm text-text">{c.session_id}</span>
                  </div>
                  <span className="text-xs text-text-muted">
                    {new Date(c.updatedAt).toLocaleDateString('es-ES', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Suggestions */}
        <section className="ds-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="space-y-1">
              <span className="ds-sec-label text-xs">— Suggestions</span>
              <h2 className="ds-display text-sm">Recomendaciones</h2>
            </div>
          </div>

          {!suggestions.length ? (
            <p className="text-sm text-text-muted py-4 text-center">
              Todo está en orden. No hay sugerencias.
            </p>
          ) : (
            <ul className="space-y-2">
              {suggestions.map((s, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-lg px-3 py-2
                             bg-bg border border-border"
                >
                  <AlertTriangle size={14} className="text-accent mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-text">{s.message}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quick actions */}
      <section>
        <div className="space-y-2 mb-4">
          <span className="ds-sec-label text-xs">— Quick Actions</span>
          <h2 className="ds-display text-sm">Acciones rápidas</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <QuickAction
            icon={<Layers size={16} />}
            label="Crear flujo"
            description="Configurar un nuevo flujo"
            onClick={() => navigate('/flows')}
          />
          <QuickAction
            icon={<Link2 size={16} />}
            label="Agregar endpoint"
            description="Conectar nueva API"
            onClick={() => navigate('/endpoints')}
          />
          <QuickAction
            icon={<Bot size={16} />}
            label="Probar chat"
            description="Abrir simulador"
            onClick={() => navigate('/simulator')}
          />
        </div>
      </section>
    </div>
  );
}

interface MetricCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub: string;
  isText?: boolean;
}

function MetricCard({ icon, label, value, sub, isText }: MetricCardProps) {
  return (
    <div className="ds-card rounded-xl p-4 hover:border-accent-55 transition-colors duration-200">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-xs text-text-muted uppercase tracking-caps">{label}</span>
      </div>
      <div className="space-y-0.5">
        <p className={cn(
          'text-2xl font-display font-display text-text-strong',
          isText && 'text-lg'
        )}>
          {value}
        </p>
        <p className="text-xs text-text-faint">{sub}</p>
      </div>
    </div>
  );
}

interface QuickActionProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  onClick: () => void;
}

function QuickAction({ icon, label, description, onClick }: QuickActionProps) {
  return (
    <button
      onClick={onClick}
      className="ds-card rounded-lg p-4 text-left hover:border-accent-55
                 transition-colors duration-200 group"
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 rounded bg-accent-22 flex items-center justify-center
                       group-hover:bg-accent-33 transition-colors duration-200">
          {icon}
        </div>
        <span className="text-sm font-medium text-text group-hover:text-accent
                          transition-colors duration-200">
          {label}
        </span>
      </div>
      <p className="text-xs text-text-muted">{description}</p>
    </button>
  );
}
