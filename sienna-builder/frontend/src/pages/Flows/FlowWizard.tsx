import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, AlertTriangle, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useApiGet, useApiSend } from '../../api/config/customHooks';
import { flowsApi, SaveFlowResult } from '../../api/urls/flows';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { StepInfo } from './steps/StepInfo';
import { StepTrigger } from './steps/StepTrigger';
import { StepParams } from './steps/StepParams';
import { StepTemplates } from './steps/StepTemplates';
import { cn } from '../../lib/utils/cn';

const schema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  description: z.string().min(1, 'Descripción requerida'),
  active: z.boolean().default(true),
  priority: z.number().default(0),
  trigger_prompt: z.string().min(1, 'Trigger prompt requerido'),
  endpoint_id: z.string().optional(),
  param_mapping: z.array(z.object({
    param_name: z.string().min(1),
    field_label: z.string().min(1),
    required: z.boolean(),
    type: z.enum(['string', 'number', 'boolean', 'array']),
    source: z.enum(['user_input', 'static', 'context', 'ignore']).default('user_input'),
    static_value: z.string().optional(),
    missing_message: z.string().optional(),
  })).default([]),
  output: z.object({
    response_mode: z.enum(['static', 'ai']).default('static'),
    success_template: z.string().default('{{result}}'),
    empty_template: z.string().default('No encontré resultados para tu búsqueda.'),
    error_template: z.string().default('Ocurrió un error al procesar tu solicitud.'),
    success_prompt: z.string().default(''),
    empty_prompt: z.string().default(''),
    response_endpoint_id: z.string().optional(),
  }).default({}),
});

export type WizardData = z.infer<typeof schema>;

const STEPS = [
  { label: 'Info básica', key: 'info' },
  { label: 'Trigger', key: 'trigger' },
  { label: 'Parámetros', key: 'params' },
  { label: 'Templates', key: 'templates' },
];

// Fields validated per step. The backend accepts partial flows, so we only
// validate the current step before saving & advancing (the whole-form schema
// can't be used — it requires trigger_prompt, which lives on step 2).
const STEP_FIELDS: (keyof WizardData)[][] = [
  ['name', 'description'],
  ['trigger_prompt'],
  ['param_mapping', 'endpoint_id'],
  ['output'],
];

export function FlowWizard() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { projectId } = useProjectStore();
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.add);

  const [currentStep, setCurrentStep] = useState(0);
  const [savedFlowId, setSavedFlowId] = useState<string | undefined>(id);
  const [competitionWarnings, setCompetitionWarnings] = useState<
    { flow_id: string; flow_name: string; reason: string }[]
  >([]);
  const [showWarnings, setShowWarnings] = useState(false);

  const form = useForm<WizardData>({
    resolver: zodResolver(schema),
    defaultValues: {
      active: true,
      priority: 0,
      param_mapping: [],
      output: {
        response_mode: 'static',
        success_template: '{{result}}',
        empty_template: 'No encontré resultados para tu búsqueda.',
        error_template: 'Ocurrió un error al procesar tu solicitud.',
        success_prompt: '',
        empty_prompt: '',
      },
    },
  });

  const { data: existingFlow } = useApiGet(
    ['flow', projectId, id],
    () => flowsApi.get(projectId, id!),
    { enabled: isEdit && !!projectId && !!id }
  );

  useEffect(() => {
    if (existingFlow) {
      form.reset({
        name: existingFlow.name,
        description: existingFlow.description,
        active: existingFlow.active,
        priority: existingFlow.priority,
        trigger_prompt: existingFlow.trigger_prompt,
        endpoint_id: existingFlow.input?.endpoint_id,
        param_mapping: existingFlow.input?.param_mapping ?? [],
        output: {
          response_mode: existingFlow.output?.response_mode ?? 'static',
          success_template: existingFlow.output?.success_template ?? '{{result}}',
          empty_template: existingFlow.output?.empty_template ?? 'No encontré resultados para tu búsqueda.',
          error_template: existingFlow.output?.error_template ?? 'Ocurrió un error al procesar tu solicitud.',
          success_prompt: existingFlow.output?.success_prompt ?? '',
          empty_prompt: existingFlow.output?.empty_prompt ?? '',
          response_endpoint_id: existingFlow.output?.response_endpoint_id,
        },
      });
    }
  }, [existingFlow, form]);

  const buildFlowPayload = (data: WizardData) => ({
    name: data.name,
    description: data.description,
    active: data.active,
    priority: data.priority,
    trigger_prompt: data.trigger_prompt,
    input: data.endpoint_id
      ? { endpoint_id: data.endpoint_id, param_mapping: data.param_mapping }
      : null,
    output: data.output,
  });

  const { mutateAsync: saveFlow, isPending: saving } = useApiSend(
    (data: WizardData) => {
      const payload = buildFlowPayload(data);
      return savedFlowId
        ? flowsApi.update(projectId, savedFlowId, payload)
        : flowsApi.create(projectId, payload);
    },
    [['flows', projectId]],
    {},
    (result: SaveFlowResult) => {
      setSavedFlowId(result.flow._id);
      if (result.competition_warnings.length > 0) {
        setCompetitionWarnings(result.competition_warnings);
        setShowWarnings(true);
      }
    }
  );

  const handleStepSave = async () => {
    // Validate only the current step's fields, then save & advance.
    const valid = await form.trigger(STEP_FIELDS[currentStep]);
    if (!valid) return;

    const data = form.getValues();
    if (currentStep < STEPS.length - 1) {
      // Save and advance (onSuccess sets savedFlowId)
      await saveFlow(data);
      setCurrentStep((s) => s + 1);
    } else {
      // Final save
      await saveFlow(data);
      addToast(isEdit ? 'Flujo actualizado' : 'Flujo creado', 'success');
      navigate('/flows');
    }
  };

  const canGoBack = currentStep > 0;

  return (
    <div className="p-6 max-w-2xl space-y-6">
      {/* Header with editorial style */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-1 h-8 bg-accent" />
            <span className="ds-sec-label text-xs">— Wizard</span>
          </div>
          <h1 className="ds-display text-h2">
            {isEdit ? 'Editar flujo' : 'Nuevo flujo'}
          </h1>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate('/flows')}>
          <X size={14} /> Cancelar
        </Button>
      </div>

      {/* Step indicators */}
      <nav aria-label="Pasos del wizard">
        <ol className="flex items-center">
          {STEPS.map((step, idx) => (
            <li key={step.key} className="flex items-center flex-1 last:flex-none">
              <button
                type="button"
                onClick={() => savedFlowId && setCurrentStep(idx)}
                disabled={!savedFlowId && idx > 0}
                className={cn(
                  'flex items-center gap-2 text-sm font-medium transition-colors duration-200',
                  idx < currentStep && 'text-success',
                  idx === currentStep && 'text-accent',
                  idx > currentStep && 'text-text-faint',
                  (!savedFlowId && idx > 0) && 'cursor-not-allowed'
                )}
              >
                <span className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center text-xs border-2 transition-all duration-200',
                  idx < currentStep && 'border-success bg-success/20',
                  idx === currentStep && 'border-accent bg-accent/20',
                  idx > currentStep && 'border-border bg-transparent',
                )}>
                  {idx < currentStep ? <Check size={12} /> : idx + 1}
                </span>
                <span className="hidden sm:inline">{step.label}</span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className={cn(
                  'flex-1 h-px mx-2',
                  idx < currentStep ? 'bg-success' : 'bg-border'
                )} />
              )}
            </li>
          ))}
        </ol>
      </nav>

      {/* Competition warnings (Phase 3) */}
      {showWarnings && competitionWarnings.length > 0 && (
        <div className="rounded-xl border border-amber-700/50 bg-amber-900/20 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-amber-300 flex items-center gap-2">
              <AlertTriangle size={15} />
              Posibles conflictos con otros flujos
            </p>
            <button onClick={() => setShowWarnings(false)} className="text-amber-400 hover:text-amber-200 transition-colors duration-200">
              <X size={14} />
            </button>
          </div>
          {competitionWarnings.map((w) => (
            <p key={w.flow_id} className="text-xs text-amber-300/80">
              • Compite con <strong>"{w.flow_name}"</strong>: {w.reason}
            </p>
          ))}
          <p className="text-xs text-amber-400/60">Puedes continuar — es solo una advertencia.</p>
        </div>
      )}

      {/* Step content */}
      <div className="ds-card rounded-xl p-5">
        {currentStep === 0 && <StepInfo form={form} />}
        {currentStep === 1 && <StepTrigger form={form} flowId={savedFlowId} />}
        {currentStep === 2 && <StepParams form={form} />}
        {currentStep === 3 && <StepTemplates form={form} />}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="secondary"
          onClick={() => setCurrentStep((s) => s - 1)}
          disabled={!canGoBack}
        >
          Atrás
        </Button>

        <Button onClick={handleStepSave} loading={saving}>
          {currentStep === STEPS.length - 1 ? 'Guardar flujo' : 'Guardar y continuar'}
        </Button>
      </div>
    </div>
  );
}
