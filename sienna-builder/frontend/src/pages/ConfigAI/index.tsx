import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle, XCircle, Download, Upload } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import { FormError } from '../../components/ui/FormError';
import { useApiGet, useApiSend } from '../../api/config/customHooks';
import { projectsApi } from '../../api/urls/projects';
import { analyticsApi } from '../../api/urls/analytics';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { Project } from '../../types';

const schema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  api_key: z.string().min(1, 'API Key requerida'),
  base_url: z.string().url().optional().or(z.literal('')),
  model: z.string().min(1, 'Modelo requerido'),
  temperature: z.coerce.number().min(0).max(2),
  same_model_for_all: z.boolean(),
  generator_model: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export function ConfigAI() {
  const queryClient = useQueryClient();
  const { projectId, setProject } = useProjectStore();
  const addToast = useToastStore((s) => s.add);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const { data: project } = useApiGet(
    ['project', projectId],
    () => projectsApi.get(projectId),
    { enabled: !!projectId }
  );

  const { register, handleSubmit, reset, watch, formState: { errors } } =
    useForm<FormData>({
      resolver: zodResolver(schema),
      defaultValues: { temperature: 0.7, same_model_for_all: true },
    });

  const sameModelForAll = watch('same_model_for_all');

  useEffect(() => {
    if (project) {
      const ai = project.ai_config;
      reset({
        name: project.name,
        api_key: ai.api_key,
        base_url: ai.base_url ?? '',
        model: ai.model,
        temperature: ai.temperature,
        same_model_for_all: ai.same_model_for_all ?? true,
        generator_model: ai.generator_model ?? '',
      });
    }
  }, [project, reset]);

  const buildPayload = (data: FormData): Partial<Project> => ({
    name: data.name,
    ai_config: {
      api_key: data.api_key,
      base_url: data.base_url || undefined,
      model: data.model,
      temperature: data.temperature,
      same_model_for_all: data.same_model_for_all,
      generator_model: !data.same_model_for_all ? (data.generator_model || undefined) : undefined,
    },
  });

  const { mutate: createProject, isPending: creating } = useApiSend(
    (data: FormData) => projectsApi.create(buildPayload(data)),
    [['projects']],
    {},
    (p) => { setProject(p._id, p.name); addToast('Proyecto creado', 'success'); }
  );

  const { mutate: updateProject, isPending: updating } = useApiSend(
    (data: FormData) => projectsApi.update(projectId, buildPayload(data)),
    [['projects'], ['project', projectId]],
    {},
    (p) => { setProject(p._id, p.name); addToast('Configuración guardada', 'success'); }
  );

  const { mutate: testConn, isPending: testing } = useApiSend(
    () => projectsApi.testConnection(projectId),
    [],
    {},
    (r) => setTestResult({ ok: r.ok, message: r.response ?? 'OK' })
  );

  const handleExport = async () => {
    try {
      const data = await analyticsApi.exportProject(projectId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project?.name ?? 'project'}-export.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Proyecto exportado', 'success');
    } catch {
      addToast('Error al exportar', 'error');
    }
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text) as Record<string, unknown>;
        await analyticsApi.importProject(data);
        await queryClient.invalidateQueries({ queryKey: ['projects'] });
        addToast('Proyecto importado', 'success');
      } catch {
        addToast('Error al importar el archivo', 'error');
      }
    };
    input.click();
  };

  const onSubmit = (data: FormData) => {
    setTestResult(null);
    if (projectId) updateProject(data);
    else createProject(data);
  };

  const isPending = creating || updating;

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-100">
          {projectId ? 'Configuración IA' : 'Crear proyecto'}
        </h1>
        {projectId && (
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleExport}>
              <Download size={13} />
              Exportar
            </Button>
            <Button variant="ghost" size="sm" onClick={handleImport}>
              <Upload size={13} />
              Importar
            </Button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="name">Nombre del proyecto</Label>
          <Input id="name" placeholder="Mi chatbot" {...register('name')} error={!!errors.name} />
          <FormError>{errors.name?.message}</FormError>
        </div>

        <div>
          <Label htmlFor="api_key">API Key</Label>
          <Input
            id="api_key"
            type="password"
            placeholder="sk-... / gsk_..."
            {...register('api_key')}
            error={!!errors.api_key}
          />
          <FormError>{errors.api_key?.message}</FormError>
        </div>

        <div>
          <Label htmlFor="base_url">Base URL (opcional — Groq, Ollama, etc.)</Label>
          <Input
            id="base_url"
            placeholder="https://api.groq.com/openai/v1"
            {...register('base_url')}
            error={!!errors.base_url}
          />
          <p className="text-xs text-slate-500 mt-1">Dejar vacío para OpenAI directo.</p>
        </div>

        {/* Model selector */}
        <div>
          <Label htmlFor="model">Modelo</Label>
          <Input
            id="model"
            placeholder="gpt-4o, llama-3.3-70b-versatile, …"
            {...register('model')}
            error={!!errors.model}
          />
          <p className="text-xs text-slate-500 mt-1">
            Revisa los modelos disponibles en la documentación de tu proveedor.
          </p>
          <FormError>{errors.model?.message}</FormError>
        </div>

        {/* Temperature slider */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <Label>Temperature</Label>
            <span className="text-xs text-slate-400">{watch('temperature')?.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.1"
            {...register('temperature', { valueAsNumber: true })}
            className="w-full h-1.5 rounded-full accent-blue-500 bg-slate-600 cursor-pointer"
          />
          <div className="flex justify-between text-xs text-slate-500 mt-0.5">
            <span>0 — determinista</span>
            <span>2 — creativo</span>
          </div>
        </div>

        {/* Same model for all */}
        <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-700/40 border border-slate-600">
          <input
            id="same_model"
            type="checkbox"
            {...register('same_model_for_all')}
            className="w-4 h-4 mt-0.5 rounded accent-blue-500"
          />
          <div>
            <Label htmlFor="same_model" className="mb-0">
              Usar el mismo modelo para todo
            </Label>
            <p className="text-xs text-slate-400">
              Si lo desmarcas, puedes elegir un modelo diferente para generación de prompts.
            </p>
          </div>
        </div>

        {!sameModelForAll && (
          <div>
            <Label htmlFor="generator_model">Modelo para generación de prompts</Label>
            <Input
              id="generator_model"
              placeholder="nombre-del-modelo"
              {...register('generator_model')}
            />
            <p className="text-xs text-slate-500 mt-1">
              Usado para: generar triggers, detectar competencia entre flujos.
            </p>
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" loading={isPending}>
            {projectId ? 'Guardar cambios' : 'Crear proyecto'}
          </Button>
          {projectId && (
            <Button
              type="button"
              variant="secondary"
              loading={testing}
              onClick={() => testConn(undefined as never)}
            >
              Probar conexión
            </Button>
          )}
        </div>

        {testResult && (
          <div
            className={`flex items-center gap-2 text-sm rounded-lg p-3 border ${
              testResult.ok
                ? 'bg-green-900/20 text-green-300 border-green-800/50'
                : 'bg-red-900/20 text-red-300 border-red-800/50'
            }`}
          >
            {testResult.ok ? <CheckCircle size={15} /> : <XCircle size={15} />}
            {testResult.ok
              ? `Conexión OK — respuesta: "${testResult.message}"`
              : testResult.message}
          </div>
        )}
      </form>
    </div>
  );
}
