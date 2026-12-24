import { useState, useEffect } from 'react';
import { Eye, Copy } from 'lucide-react';
import { UseFormReturn } from 'react-hook-form';
import { Label } from '../../../components/ui/Label';
import { Select } from '../../../components/ui/Select';
import { Button } from '../../../components/ui/Button';
import { TemplateEditor } from '../../../components/TemplateEditor';
import { WizardData } from '../FlowWizard';
import { useApiGet } from '../../../api/config/customHooks';
import { projectsApi } from '../../../api/urls/projects';
import { flowsApi } from '../../../api/urls/flows';
import { useProjectStore } from '../../../store/useProjectStore';
import { ExternalEndpoint } from '../../../types';
import { cn } from '../../../lib/utils/cn';
import Mustache from 'mustache';

interface StepTemplatesProps {
  form: UseFormReturn<WizardData>;
}

export function StepTemplates({ form }: StepTemplatesProps) {
  const { projectId } = useProjectStore();
  const { watch, setValue, register } = form;
  const [previewTarget, setPreviewTarget] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [aiPreviewLoading, setAiPreviewLoading] = useState(false);

  const endpointId = watch('endpoint_id');
  const mode = watch('output.response_mode') ?? 'static';
  const successTemplate = watch('output.success_template');
  const emptyTemplate = watch('output.empty_template');
  const errorTemplate = watch('output.error_template');
  const successPrompt = watch('output.success_prompt');
  const emptyPrompt = watch('output.empty_prompt');

  const { data: project } = useApiGet(
    ['project', projectId],
    () => projectsApi.get(projectId),
    { enabled: !!projectId }
  );

  const endpoint = project?.external_endpoints.find(
    (e: ExternalEndpoint) => e._id === endpointId
  );

  // Filter only response endpoints (for sending final results)
  const responseEndpoints: ExternalEndpoint[] = project?.external_endpoints
    ?.filter(ep => ep.category === 'response' && ep.method === 'GET')
    ?? [];

  // Auto-clear response endpoint when request endpoint is cleared
  // If no request endpoint, there's no data to send to a response endpoint
  useEffect(() => {
    if (!endpointId || endpointId === '') {
      setValue('output.response_endpoint_id', '');
    }
  }, [endpointId, setValue]);

  const fields = endpoint?.fields?.map((f) => ({
    name: f.name,
    path: f.name,
    type: f.type,
    example: null,
  })) ?? [];

  const buildSampleData = (): Record<string, unknown> => {
    const sample: Record<string, unknown> = {};
    endpoint?.fields?.forEach((f) => {
      sample[f.name] =
        f.type === 'number' ? 123 : f.type === 'boolean' ? true : `[${f.name}]`;
    });
    // Also provide items array
    if (endpoint?.fields?.length) {
      sample.items = [sample];
    }
    return sample;
  };

  // Renders the template/prompt with sample data so the author can preview either
  // the final Mustache output (static) or the prompt the LLM will receive (AI).
  const handlePreview = (label: string, template: string) => {
    setPreviewTarget(label);
    try {
      setPreviewText(Mustache.render(template, buildSampleData()));
    } catch (err) {
      setPreviewText(`Error en template: ${err}`);
    }
  };

  // AI mode: render the prompt with sample data, then ask the project's LLM to
  // produce the response so the author can test the prompt live.
  const handlePreviewAI = async (label: string, promptTemplate: string) => {
    if (!projectId || aiPreviewLoading) return;
    setAiPreviewLoading(true);
    setPreviewTarget(label);
    setPreviewText('Generando respuesta con IA...');
    try {
      const renderedPrompt = Mustache.render(promptTemplate, buildSampleData());
      const res = await flowsApi.previewResponse(projectId, renderedPrompt);
      setPreviewText(
        res.error ? `⚠️ ${res.error}` : res.response || '(la IA no devolvió contenido)'
      );
    } catch (err) {
      setPreviewText(
        `Error al previsualizar con IA: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setAiPreviewLoading(false);
    }
  };

  const copyField = (name: string) => {
    navigator.clipboard.writeText(`{{${name}}}`);
  };

  return (
    <div className="flex gap-5">
      {/* Templates / prompts — main column */}
      <div className="flex-1 space-y-5">
        {/* Response endpoint selector */}
        {responseEndpoints.length > 0 && (
          <div className="p-3 rounded-lg bg-blue-900/20 border border-blue-700/50">
            <Label className="text-xs text-blue-300 mb-1">Endpoint para enviar resultado (opcional)</Label>
            <Select {...register('output.response_endpoint_id')} className="text-xs py-1.5">
              <option value="">No enviar a endpoint</option>
              {responseEndpoints.map((ep) => (
                <option key={ep._id} value={ep._id}>
                  {ep.name} (GET)
                </option>
              ))}
            </Select>
            <p className="text-xs text-blue-300/70 mt-1">
              Después de completar el flujo, se llamará a este endpoint con el resultado. Útil para webhooks, analytics o notificaciones.
            </p>
          </div>
        )}

        {/* Info box: show different message based on whether endpoint exists */}
        {endpointId ? (
          // CASE: With endpoint → show syntax help
          fields.length > 0 ? (
            <div className="p-3 rounded-lg bg-slate-700/50 border border-slate-600 text-xs text-slate-400">
              <p className="font-medium text-slate-300 mb-1">Sintaxis</p>
              <p>
                <code className="text-blue-300">{'{{campo}}'}</code> para valores,{' '}
                <code className="text-blue-300">{'{{#items}}...{{/items}}'}</code> para arrays.
                Escribe <code className="text-amber-300">{'{'}</code> para autocompletar.
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-700/50 border border-slate-600 text-xs text-slate-400">
              <p className="font-medium text-slate-300 mb-1">Endpoint sin campos definidos</p>
              <p>
                El endpoint seleccionado no tiene campos configurados. La respuesta será <strong>texto fijo</strong>{' '}
                o <strong>generado por IA</strong> sin variables externas.
              </p>
            </div>
          )
        ) : (
          // CASE: Without endpoint → show clear explanation of two modes
          <div className="p-3 rounded-lg bg-blue-900/20 border border-blue-700/50 text-xs text-blue-300/90">
            <p className="font-medium mb-2">🔹 Flujo sin endpoint de datos</p>
            <p className="mb-2">
              Este flujo <strong>no llama a APIs externas</strong>. Dos opciones disponibles:
            </p>
            <ul className="list-disc ml-4 space-y-1 mb-2">
              <li><strong>Modo estático:</strong> Respuestas predefinidas (sin IA)</li>
              <li><strong>Modo IA:</strong> La IA responde usando solo el mensaje del usuario (sin variables externas)</li>
            </ul>
            <p className="text-blue-300/70">
              No hay variables <code>{'{{campo}}'}</code> disponibles porque no hay origen de datos.
            </p>
          </div>
        )}

        {/* Response mode toggle */}
        <div className="flex gap-3">
          {(['static', 'ai'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setValue('output.response_mode', m)}
              className={cn(
                'flex-1 rounded-lg border py-2.5 text-sm font-medium transition-all',
                mode === m
                  ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                  : 'border-slate-600 text-slate-400 hover:border-slate-500'
              )}
            >
              {m === 'static' ? 'Plantilla estática (Mustache)' : 'Generado por IA'}
            </button>
          ))}
        </div>

        {mode === 'ai' && (
          <p className="text-xs text-slate-400 -mt-2">
            {endpointId ? (
              <>
                En modo IA escribís un <strong>prompt</strong> con{' '}
                <code className="text-blue-300">{'{{campo}}'}</code>; la IA reemplaza los campos
                con los datos reales del endpoint y redacta la respuesta. El caso de{' '}
                <strong>error</strong> (endpoint caído) sigue siendo estático.
              </>
            ) : (
              <>
                En modo IA escribís un <strong>prompt</strong> para guiar la respuesta. La IA procesará{' '}
                el mensaje del usuario sin datos externos (sin <code className="text-blue-300">{'{{campo}}'}</code>).
                Útil para respuestas conversacionales o generales.
              </>
            )}
          </p>
        )}

        {mode === 'ai' ? (
          <>
            {/* success prompt */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Prompt — Resultado exitoso</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={aiPreviewLoading}
                  onClick={() => handlePreviewAI('success (IA)', successPrompt ?? '')}
                >
                  <Eye size={12} />
                  Probar con IA
                </Button>
              </div>
              <TemplateEditor
                value={successPrompt ?? ''}
                onChange={(v) => setValue('output.success_prompt', v)}
                fields={fields}
                rows={5}
                placeholder={'Usá {{title}} y {{description}} para armar un título con emojis, y agregá {{amenities}} de forma clara.'}
              />
              <p className="text-xs text-slate-500 mt-1">
                La IA recibe este prompt ya con los datos reales y redacta el mensaje al usuario.
              </p>
            </div>

            {/* empty prompt */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Prompt — Sin resultados</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={aiPreviewLoading}
                  onClick={() => handlePreviewAI('empty (IA)', emptyPrompt ?? '')}
                >
                  <Eye size={12} />
                  Probar con IA
                </Button>
              </div>
              <TemplateEditor
                value={emptyPrompt ?? ''}
                onChange={(v) => setValue('output.empty_prompt', v)}
                fields={fields}
                rows={3}
                placeholder="No hay resultados. Invitá al usuario a reformular la búsqueda de forma amable."
              />
            </div>

            {/* error template (static — no data to feed the AI) */}
            <div>
              <Label>Mensaje de error (estático)</Label>
              <TemplateEditor
                value={errorTemplate ?? ''}
                onChange={(v) => setValue('output.error_template', v)}
                fields={fields}
                rows={2}
                placeholder="Ocurrió un error al procesar tu solicitud."
              />
              <p className="text-xs text-slate-500 mt-1">
                Se usa si el endpoint falla (no hay datos para la IA).
              </p>
            </div>
          </>
        ) : (
          <>
            {(['success', 'empty', 'error'] as const).map((type) => {
              const labels = {
                success: 'Template — Resultado exitoso',
                empty: 'Template — Sin resultados',
                error: 'Template — Error del endpoint',
              };
              const values = {
                success: successTemplate,
                empty: emptyTemplate,
                error: errorTemplate,
              };
              const setters = {
                success: (v: string) => setValue('output.success_template', v),
                empty: (v: string) => setValue('output.empty_template', v),
                error: (v: string) => setValue('output.error_template', v),
              };
              const placeholders = {
                success: 'Se encontraron {{total}} resultados:\n{{#items}}- {{nombre}}{{/items}}',
                empty: 'No encontré resultados para tu búsqueda.',
                error: 'Ocurrió un error al procesar tu solicitud.',
              };

              return (
                <div key={type}>
                  <div className="flex items-center justify-between mb-1">
                    <Label>{labels[type]}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePreview(labels[type], values[type] ?? '')}
                    >
                      <Eye size={12} />
                      Previsualizar
                    </Button>
                  </div>
                  <TemplateEditor
                    value={values[type] ?? ''}
                    onChange={setters[type]}
                    fields={fields}
                    rows={type === 'success' ? 5 : 3}
                    placeholder={placeholders[type]}
                  />
                </div>
              );
            })}
          </>
        )}

        {/* Preview panel */}
        {previewTarget && (
          <div className="rounded-xl border border-blue-700/50 bg-blue-900/20 p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-blue-300">
                Previsualización — {previewTarget} (datos de ejemplo)
              </p>
              <button
                onClick={() => setPreviewTarget(null)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                cerrar ×
              </button>
            </div>
            <pre className="text-sm text-slate-200 whitespace-pre-wrap bg-slate-900 rounded-lg p-3">
              {previewText || '(vacío)'}
            </pre>
          </div>
        )}
      </div>

      {/* Variables sidebar - only show if endpoint exists AND has fields */}
      {fields.length > 0 && endpointId && (
        <aside className="w-52 flex-shrink-0">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Variables disponibles
          </p>
          <div className="space-y-1">
            {fields.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => copyField(f.name)}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-1.5
                           bg-slate-800 hover:bg-slate-700 transition-colors group text-left"
                title="Clic para copiar"
              >
                <div>
                  <code className="text-xs text-blue-400">{`{{${f.name}}}`}</code>
                  <p className="text-xs text-slate-500">{f.type}</p>
                </div>
                <Copy
                  size={11}
                  className="text-slate-600 group-hover:text-slate-400 transition-colors"
                />
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-600 mt-2">Clic para copiar al portapapeles</p>
        </aside>
      )}
    </div>
  );
}
