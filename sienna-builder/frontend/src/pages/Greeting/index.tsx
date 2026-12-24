import { useEffect, useState, useRef } from 'react';
import { Bot, User, Send } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Label } from '../../components/ui/Label';
import { Textarea } from '../../components/ui/Textarea';
import { useApiGet, useApiSend } from '../../api/config/customHooks';
import { projectsApi } from '../../api/urls/projects';
import { chatApi } from '../../api/urls/chat';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { cn } from '../../lib/utils/cn';

interface Message { role: 'user' | 'assistant'; content: string; }

export function Greeting() {
  const { projectId } = useProjectStore();
  const addToast = useToastStore((s) => s.add);

  const [type, setType] = useState<'static' | 'ai'>('static');
  const [message, setMessage] = useState('¡Hola! ¿En qué puedo ayudarte?');
  const [prompt, setPrompt] = useState('');

  // Test simulator
  const [testMessages, setTestMessages] = useState<Message[]>([]);
  const [testInput, setTestInput] = useState('');
  const [testing, setTesting] = useState(false);
  const testSessionId = useRef(`test-greeting-${Date.now()}`);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: project } = useApiGet(
    ['project', projectId],
    () => projectsApi.get(projectId),
    { enabled: !!projectId }
  );

  useEffect(() => {
    if (project?.greeting) {
      setType(project.greeting.type);
      setMessage(project.greeting.message ?? '¡Hola! ¿En qué puedo ayudarte?');
      setPrompt(project.greeting.prompt ?? '');
    }
  }, [project]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [testMessages]);

  const { mutate: save, isPending: saving } = useApiSend(
    () =>
      projectsApi.update(projectId, {
        greeting: {
          type,
          message: type === 'static' ? message : undefined,
          prompt: type === 'ai' ? prompt : undefined,
        },
      } as Parameters<typeof projectsApi.update>[1]),
    [['project', projectId]],
    {},
    () => addToast('Greeting guardado', 'success')
  );

  const handleTestGreeting = async () => {
    if (!projectId) return;
    setTesting(true);
    setTestMessages([]);
    testSessionId.current = `test-greeting-${Date.now()}`;
    try {
      const res = await chatApi.greeting({
        project_id: projectId,
        session_id: testSessionId.current,
      });
      setTestMessages([{ role: 'assistant', content: res.response }]);
      if (res.debug?.error) {
        // AI greeting failed server-side and fell back to a static message —
        // surface the reason so the user knows their AI config needs attention.
        addToast(res.debug.error, 'info');
      }
    } catch {
      addToast('Error al obtener el greeting', 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleTestSend = async () => {
    const trimmed = testInput.trim();
    if (!trimmed || testing) return;
    setTestInput('');
    setTestMessages((msgs) => [...msgs, { role: 'user', content: trimmed }]);
    setTesting(true);
    try {
      const res = await chatApi.send({
        project_id: projectId,
        session_id: testSessionId.current,
        message: trimmed,
      });
      setTestMessages((msgs) => [...msgs, { role: 'assistant', content: res.response }]);
    } catch {
      addToast('Error al enviar mensaje', 'error');
    } finally {
      setTesting(false);
    }
  };

  if (!projectId) return <p className="p-6 text-slate-400">Selecciona un proyecto primero.</p>;

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <h1 className="text-xl font-semibold text-slate-100">Greeting</h1>

      {/* Type selector */}
      <div className="flex gap-3">
        {(['static', 'ai'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={cn(
              'flex-1 rounded-lg border py-2.5 text-sm font-medium transition-all',
              type === t
                ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                : 'border-slate-600 text-slate-400 hover:border-slate-500'
            )}
          >
            {t === 'static' ? 'Mensaje estático' : 'Generado por IA'}
          </button>
        ))}
      </div>

      {type === 'static' ? (
        <div>
          <Label htmlFor="message">Mensaje de bienvenida</Label>
          <Textarea
            id="message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="¡Hola! ¿En qué puedo ayudarte?"
          />
        </div>
      ) : (
        <div>
          <Label htmlFor="prompt">Prompt de personalidad</Label>
          <Textarea
            id="prompt"
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Eres un asistente amable para un portal inmobiliario. Genera un saludo cálido y breve..."
          />
          <div className="mt-2 p-3 rounded-lg bg-slate-700/50 border border-slate-600 flex items-start gap-2">
            <Bot size={14} className="text-blue-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-slate-400">
              El LLM usará este prompt para generar un saludo único cada vez que inicie una sesión.
            </p>
          </div>
        </div>
      )}

      <Button onClick={() => save(undefined as never)} loading={saving}>
        Guardar greeting
      </Button>

      {/* Test simulator */}
      <div className="rounded-xl border border-slate-600 bg-slate-800/50 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
          <p className="text-sm font-medium text-slate-300">Probar greeting</p>
          <Button variant="secondary" size="sm" loading={testing} onClick={handleTestGreeting}>
            Iniciar sesión de prueba
          </Button>
        </div>

        <div className="p-4 min-h-[120px] max-h-64 overflow-y-auto space-y-3">
          {testMessages.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">
              Clic en "Iniciar sesión" para ver el greeting
            </p>
          )}
          {testMessages.map((msg, i) => (
            <div key={i} className={cn('flex items-start gap-2', msg.role === 'user' && 'flex-row-reverse')}>
              <div className={cn(
                'w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0',
                msg.role === 'user' ? 'bg-blue-600' : 'bg-slate-700'
              )}>
                {msg.role === 'user' ? <User size={12} /> : <Bot size={12} />}
              </div>
              <div className={cn(
                'max-w-[80%] rounded-xl px-3 py-2 text-sm',
                msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-100'
              )}>
                {msg.content}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {testMessages.length > 0 && (
          <div className="border-t border-slate-700 p-3 flex gap-2">
            <input
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTestSend()}
              placeholder="Continúa la conversación..."
              className="flex-1 text-xs bg-slate-800 border border-slate-600 rounded-lg px-3 py-2
                         text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={handleTestSend}
              disabled={!testInput.trim() || testing}
              className="p-2 rounded-lg bg-blue-600 text-white disabled:opacity-50 hover:bg-blue-700 transition-colors"
            >
              <Send size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
