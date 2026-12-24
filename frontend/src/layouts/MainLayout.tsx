import { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Bot, Settings, Link2, Layers, MessageCircle,
  FileText, ChevronDown, Plus,
} from 'lucide-react';
import { cn } from '../lib/utils/cn';
import { useProjectStore } from '../store/useProjectStore';
import { useApiGet } from '../api/config/customHooks';
import { projectsApi } from '../api/urls/projects';
import { Project } from '../types';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/simulator', icon: Bot, label: 'Simulator' },
];

const configItems = [
  { to: '/config', icon: Settings, label: 'AI Config' },
  { to: '/endpoints', icon: Link2, label: 'Endpoints' },
  { to: '/flows', icon: Layers, label: 'Flows' },
  { to: '/greeting', icon: MessageCircle, label: 'Greeting' },
];

const analysisItems = [
  { to: '/logs', icon: FileText, label: 'Logs' },
];

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { projectId, projectName, setProject } = useProjectStore();
  const navigate = useNavigate();

  const { data: projects = [] } = useApiGet(['projects'], projectsApi.list);

  const handleProjectChange = (id: string) => {
    const p = projects.find((p: Project) => p._id === id);
    if (p) setProject(p._id, p.name);
  };

  return (
    <div className="flex h-screen bg-bg">
      {/* Sidebar */}
      <nav
        className="w-60 flex flex-col bg-surface border-r border-border flex-shrink-0"
        aria-label="Main navigation"
      >
        {/* Header */}
        <div className="px-4 py-4 border-b border-border">
          <div className="flex items-center gap-2.5 mb-3.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-sm shadow-indigo-950/60 flex items-center justify-center">
              <Bot size={15} className="text-white" />
            </div>
            <span className="font-display font-bold text-text-strong text-sm tracking-tight">
              FriggaSlice
            </span>
          </div>

          {/* Project selector */}
          <div className="relative">
            <select
              value={projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              className="w-full appearance-none bg-bg border border-border rounded-lg
                         text-xs text-text pl-2.5 pr-6 py-1.5 cursor-pointer
                         focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent-33"
            >
              <option value="">Select project...</option>
              {projects.map((p: Project) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown
              size={11}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
            />
          </div>

          {!projectId && (
            <button
              onClick={() => navigate('/config')}
              className="mt-2 w-full flex items-center justify-center gap-1.5 text-xs
                         text-accent hover:text-accent-55 transition-colors duration-200"
            >
              <Plus size={11} />
              New project
            </button>
          )}

          {projectId && projectName && (
            <p className="mt-1 text-xs text-text-faint truncate">{projectName}</p>
          )}
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto py-3 space-y-0.5 px-2">
          <NavSection items={navItems} />
          <SectionDivider label="Configuration" />
          <NavSection items={configItems} />
          <SectionDivider label="Analytics" />
          <NavSection items={analysisItems} />
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto" id="main-content">
        {children}
      </main>
    </div>
  );
}

function NavSection({ items }: { items: typeof navItems }) {
  return (
    <>
      {items.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-200',
              isActive
                ? 'bg-accent-22 text-accent font-medium border border-accent-55'
                : 'text-text-muted hover:bg-surface hover:text-text'
            )
          }
        >
          <Icon size={16} />
          {label}
        </NavLink>
      ))}
    </>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <p className="px-3 pt-4 pb-1 text-xs font-medium text-text-faint uppercase tracking-label">
      {label}
    </p>
  );
}
