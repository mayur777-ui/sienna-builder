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
  name: z.string().min(1, 'Name is required'),
  api_key: z.string().min(1, 'API Key is required'),
  base_url: z.string().url().optional().or(z.literal('')),
  model: z.string().min(1, 'Model is required'),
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
    (p) => { setProject(p._id, p.name); addToast('Project created', 'success'); }
  );

  const { mutate: updateProject, isPending: updating } = useApiSend(
    (data: FormData) => projectsApi.update(projectId, buildPayload(data)),
    [['projects'], ['project', projectId]],
    {},
    (p) => { setProject(p._id, p.name); addToast('Configuration saved', 'success'); }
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
      addToast('Project exported', 'success');
    } catch {
      addToast('Failed to export', 'error');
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
        addToast('Project imported', 'success');
      } catch {
        addToast('Failed to import file', 'error');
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
          {projectId ? 'AI Configuration' : 'Create project'}
        </h1>
        {projectId && (
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleExport}>
              <Download size={13} />
              Export
            </Button>
            <Button variant="ghost" size="sm" onClick={handleImport}>
              <Upload size={13} />
              Import
            </Button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="name">Project name</Label>
          <Input id="name" placeholder="My chatbot" {...register('name')} error={!!errors.name} />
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
          <Label htmlFor="base_url">Base URL (optional — Groq, Ollama, etc.)</Label>
          <Input
            id="base_url"
            placeholder="https://api.groq.com/openai/v1"
            {...register('base_url')}
            error={!!errors.base_url}
          />
          <p className="text-xs text-slate-500 mt-1">Leave empty for direct OpenAI.</p>
        </div>

        {/* Model selector */}
        <div>
          <Label htmlFor="model">Model</Label>
          <Input
            id="model"
            placeholder="gpt-4o, llama-3.3-70b-versatile, …"
            {...register('model')}
            error={!!errors.model}
          />
          <p className="text-xs text-slate-500 mt-1">
            Check available models in your provider&apos;s documentation.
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
            <span>0 — deterministic</span>
            <span>2 — creative</span>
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
              Use the same model for everything
            </Label>
            <p className="text-xs text-slate-400">
              If unchecked, you can choose a different model for prompt generation.
            </p>
          </div>
        </div>

        {!sameModelForAll && (
          <div>
            <Label htmlFor="generator_model">Model for prompt generation</Label>
            <Input
              id="generator_model"
              placeholder="model-name"
              {...register('generator_model')}
            />
            <p className="text-xs text-slate-500 mt-1">
              Used for: generating triggers, detecting competition between flows.
            </p>
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" loading={isPending}>
            {projectId ? 'Save changes' : 'Create project'}
          </Button>
          {projectId && (
            <Button
              type="button"
              variant="secondary"
              loading={testing}
              onClick={() => testConn(undefined as never)}
            >
              Test connection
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
              ? `Connection OK — response: "${testResult.message}"`
              : testResult.message}
          </div>
        )}
      </form>
    </div>
  );
}
