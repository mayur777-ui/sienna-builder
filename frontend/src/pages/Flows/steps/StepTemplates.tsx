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
      setPreviewText(`Template error: ${err}`);
    }
  };

  // AI mode: render the prompt with sample data, then ask the project's LLM to
  // produce the response so the author can test the prompt live.
  const handlePreviewAI = async (label: string, promptTemplate: string) => {
    if (!projectId || aiPreviewLoading) return;
    setAiPreviewLoading(true);
    setPreviewTarget(label);
    setPreviewText('Generating AI response...');
    try {
      const renderedPrompt = Mustache.render(promptTemplate, buildSampleData());
      const res = await flowsApi.previewResponse(projectId, renderedPrompt);
      setPreviewText(
        res.error ? `⚠️ ${res.error}` : res.response || '(AI returned no content)'
      );
    } catch (err) {
      setPreviewText(
        `Error previewing with AI: ${err instanceof Error ? err.message : String(err)}`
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
            <Label className="text-xs text-blue-300 mb-1">Endpoint to send result (optional)</Label>
            <Select {...register('output.response_endpoint_id')} className="text-xs py-1.5">
              <option value="">Do not send to endpoint</option>
              {responseEndpoints.map((ep) => (
                <option key={ep._id} value={ep._id}>
                  {ep.name} (GET)
                </option>
              ))}
            </Select>
            <p className="text-xs text-blue-300/70 mt-1">
              After completing the flow, this endpoint will be called with the result. Useful for webhooks, analytics, or notifications.
            </p>
          </div>
        )}

        {/* Info box: show different message based on whether endpoint exists */}
        {endpointId ? (
          // CASE: With endpoint → show syntax help
          fields.length > 0 ? (
            <div className="p-3 rounded-lg bg-slate-700/50 border border-slate-600 text-xs text-slate-400">
              <p className="font-medium text-slate-300 mb-1">Syntax</p>
              <p>
                <code className="text-blue-300">{'{{field}}'}</code> for values,{' '}
                <code className="text-blue-300">{'{{#items}}...{{/items}}'}</code> for arrays.
                Type <code className="text-amber-300">{'{'}</code> to autocomplete.
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-700/50 border border-slate-600 text-xs text-slate-400">
              <p className="font-medium text-slate-300 mb-1">Endpoint without defined fields</p>
              <p>
                The selected endpoint has no configured fields. The response will be <strong>static text</strong>{' '}
                or <strong>AI-generated</strong> without external variables.
              </p>
            </div>
          )
        ) : (
          // CASE: Without endpoint → show clear explanation of two modes
          <div className="p-3 rounded-lg bg-blue-900/20 border border-blue-700/50 text-xs text-blue-300/90">
            <p className="font-medium mb-2">🔹 Flow without data endpoint</p>
            <p className="mb-2">
              This flow <strong>does not call external APIs</strong>. Two options available:
            </p>
            <ul className="list-disc ml-4 space-y-1 mb-2">
              <li><strong>Static mode:</strong> Predefined responses (no AI)</li>
              <li><strong>AI mode:</strong> AI responds using only the user message (no external variables)</li>
            </ul>
            <p className="text-blue-300/70">
              No <code>{'{{field}}'}</code> variables are available because there is no data source.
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
              {m === 'static' ? 'Static template (Mustache)' : 'AI-generated'}
            </button>
          ))}
        </div>

        {mode === 'ai' && (
          <p className="text-xs text-slate-400 -mt-2">
            {endpointId ? (
              <>
                In AI mode you write a <strong>prompt</strong> with{' '}
                <code className="text-blue-300">{'{{field}}'}</code>; the AI replaces the fields
                with real endpoint data and drafts the response. The{' '}
                <strong>error</strong> case (endpoint down) remains static.
              </>
            ) : (
              <>
                In AI mode you write a <strong>prompt</strong> to guide the response. The AI will process{' '}
                the user message without external data (no <code className="text-blue-300">{'{{field}}'}</code>).
                Useful for conversational or general responses.
              </>
            )}
          </p>
        )}

        {mode === 'ai' ? (
          <>
            {/* success prompt */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Prompt — Successful result</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={aiPreviewLoading}
                  onClick={() => handlePreviewAI('success (AI)', successPrompt ?? '')}
                >
                  <Eye size={12} />
                  Test with AI
                </Button>
              </div>
              <TemplateEditor
                value={successPrompt ?? ''}
                onChange={(v) => setValue('output.success_prompt', v)}
                fields={fields}
                rows={5}
                placeholder={'Use {{title}} and {{description}} to build a title with emojis, and include {{amenities}} clearly.'}
              />
              <p className="text-xs text-slate-500 mt-1">
                The AI receives this prompt with the real data and writes the message to the user.
              </p>
            </div>

            {/* empty prompt */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Prompt — No results</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={aiPreviewLoading}
                  onClick={() => handlePreviewAI('empty (AI)', emptyPrompt ?? '')}
                >
                  <Eye size={12} />
                  Test with AI
                </Button>
              </div>
              <TemplateEditor
                value={emptyPrompt ?? ''}
                onChange={(v) => setValue('output.empty_prompt', v)}
                fields={fields}
                rows={3}
                placeholder="No results found. Politely invite the user to rephrase their search."
              />
            </div>

            {/* error template (static — no data to feed the AI) */}
            <div>
              <Label>Error message (static)</Label>
              <TemplateEditor
                value={errorTemplate ?? ''}
                onChange={(v) => setValue('output.error_template', v)}
                fields={fields}
                rows={2}
                placeholder="An error occurred while processing your request."
              />
              <p className="text-xs text-slate-500 mt-1">
                Used if the endpoint fails (no data for AI).
              </p>
            </div>
          </>
        ) : (
          <>
            {(['success', 'empty', 'error'] as const).map((type) => {
              const labels = {
                success: 'Template — Successful result',
                empty: 'Template — No results',
                error: 'Template — Endpoint error',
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
                success: 'Found {{total}} results:\n{{#items}}- {{name}}{{/items}}',
                empty: 'No results found for your search.',
                error: 'An error occurred while processing your request.',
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
                      Preview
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
                Preview — {previewTarget} (sample data)
              </p>
              <button
                onClick={() => setPreviewTarget(null)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                close ×
              </button>
            </div>
            <pre className="text-sm text-slate-200 whitespace-pre-wrap bg-slate-900 rounded-lg p-3">
              {previewText || '(empty)'}
            </pre>
          </div>
        )}
      </div>

      {/* Variables sidebar - only show if endpoint exists AND has fields */}
      {fields.length > 0 && endpointId && (
        <aside className="w-52 flex-shrink-0">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Available variables
          </p>
          <div className="space-y-1">
            {fields.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => copyField(f.name)}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-1.5
                           bg-slate-800 hover:bg-slate-700 transition-colors group text-left"
                title="Click to copy"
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
          <p className="text-xs text-slate-600 mt-2">Click to copy to clipboard</p>
        </aside>
      )}
    </div>
  );
}
