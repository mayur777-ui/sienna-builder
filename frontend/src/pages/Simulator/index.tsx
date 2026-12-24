import { useEffect } from 'react';
import { Bot, ChevronDown } from 'lucide-react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { useApiGet } from '../../api/config/customHooks';
import { projectsApi } from '../../api/urls/projects';
import { chatApi } from '../../api/urls/chat';
import { ChatPanel } from './ChatPanel';
import { DebugPanel } from './DebugPanel';
import { Project } from '../../types';
import { cn } from '../../lib/utils/cn';

export function Simulator() {
  const {
    projectId,
    sessionId,
    messages,
    conversationState,
    lastDebug,
    isLoading,
    setProject,
    resetSession,
    addMessage,
    setLoading,
    setResult,
  } = useSimulatorStore();

  const addToast = useToastStore((s) => s.add);
  const globalProjectId = useProjectStore((s) => s.projectId);

  useEffect(() => {
    if (!projectId && globalProjectId) {
      setProject(globalProjectId);
    }
  }, [projectId, globalProjectId, setProject]);

  const { data: projects = [], isPending: loadingProjects } = useApiGet(
    ['projects'],
    projectsApi.list
  );

  const selectedProject = projects.find((p: Project) => p._id === projectId);

  // Load greeting when project is selected (or session resets)
  useEffect(() => {
    if (!projectId || messages.length > 0) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await chatApi.greeting({ project_id: projectId, session_id: sessionId });
        if (!cancelled) {
          addMessage({ role: 'assistant', content: result.response });
          setResult(result.state, result.debug);
        }
      } catch (err) {
        if (!cancelled) addToast('Error loading greeting', 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      // Clear loading on cancel/switch so a superseded request can't leave the UI stuck.
      setLoading(false);
    };
  }, [projectId, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSend = async (text: string) => {
    if (!projectId) return;

    addMessage({ role: 'user', content: text });
    setLoading(true);

    try {
      const result = await chatApi.send({
        project_id: projectId,
        session_id: sessionId,
        message: text,
      });
      addMessage({ role: 'assistant', content: result.response });
      setResult(result.state, result.debug);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Error sending message', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    resetSession();
  };

  return (
    <div className="flex flex-col h-screen bg-bg text-text">
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-sm shadow-indigo-950/60 flex items-center justify-center">
            <Bot size={15} className="text-white" />
          </div>
          <h1 className="font-display font-bold text-text-strong tracking-tight text-sm">
            FriggaSlice
          </h1>
          <div className="flex items-center gap-1.5">
            <div className="w-px h-4 bg-border" />
            <span className="text-xs text-text-muted-2 bg-bg px-2 py-0.5 rounded border border-border">
              Simulator
            </span>
          </div>
        </div>

        {/* Project selector */}
        <div className="relative">
          <div className="flex items-center gap-2">
            <label htmlFor="project-select" className="text-xs text-text-muted-2">
              Project:
            </label>
            <div className="relative">
              <select
                id="project-select"
                value={projectId}
                onChange={(e) => setProject(e.target.value)}
                disabled={loadingProjects}
                className={cn(
                  'appearance-none bg-bg border border-border rounded-lg',
                  'text-sm text-text pl-3 pr-8 py-1.5',
                  'focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent-33 cursor-pointer',
                  'transition-colors duration-200 hover:border-border-soft'
                )}
              >
                <option value="">Select...</option>
                {projects.map((p: Project) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main split panel */}
      <main className="flex flex-1 overflow-hidden">
        {/* Chat — 60% */}
        <section
          className="flex flex-col w-[60%] border-r border-border"
          aria-label="Chat panel"
        >
          <ChatPanel
            messages={messages}
            isLoading={isLoading}
            onSend={handleSend}
            disabled={!projectId}
          />
        </section>

        {/* Debug — 40% */}
        <aside
          className="w-[40%] bg-surface/50 overflow-hidden"
          aria-label="Debug panel"
        >
          <div className="px-4 py-3 border-b border-border">
            <h2 className="ds-sec-label text-xs">— Debug</h2>
          </div>
          <DebugPanel
            sessionId={sessionId}
            projectName={selectedProject?.name ?? ''}
            state={conversationState}
            debug={lastDebug}
            onReset={handleReset}
          />
        </aside>
      </main>
    </div>
  );
}
