import { useState } from 'react';
import { Sparkles, Play, CheckCircle, XCircle, Loader2, Plus, X } from 'lucide-react';
import { Textarea } from '../../../components/ui/Textarea';
import { Label } from '../../../components/ui/Label';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { flowsApi, TriggerTestResult } from '../../../api/urls/flows';
import { useProjectStore } from '../../../store/useProjectStore';
import { useToastStore } from '../../../store/useToastStore';
import { WizardData } from '../FlowWizard';
import { UseFormReturn } from 'react-hook-form';

interface StepTriggerProps {
  form: UseFormReturn<WizardData>;
  flowId?: string;
}

interface Refinements {
  also_when: string[];
  except_when: string[];
  not_confuse_with: string[];
}

const CONFIDENCE_BADGE: Record<string, 'success' | 'warning' | 'danger' | 'ghost'> = {
  high: 'success',
  medium: 'warning',
  low: 'danger',
  none: 'ghost',
};

function ChipGroup({
  label,
  items,
  onAdd,
  onRemove,
  placeholder,
}: {
  label: string;
  items: string[];
  onAdd: (val: string) => void;
  onRemove: (idx: number) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState('');

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed) { onAdd(trimmed); setDraft(''); }
  };

  return (
    <div>
      <p className="text-xs font-medium text-slate-400 mb-1">{label}</p>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {items.map((item, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1 bg-slate-700 text-slate-200 text-xs rounded-full px-2.5 py-1"
          >
            {item}
            <button
              type="button"
              onClick={() => onRemove(i)}
              className="text-slate-400 hover:text-red-400 transition-colors"
            >
              <X size={10} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commit())}
          placeholder={placeholder}
          className="text-xs py-1.5"
        />
        <button
          type="button"
          onClick={commit}
          className="text-blue-400 hover:text-blue-300 transition-colors"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

export function StepTrigger({ form, flowId }: StepTriggerProps) {
  const { projectId } = useProjectStore();
  const addToast = useToastStore((s) => s.add);

  const { register, watch, setValue } = form;
  const description = watch('description');

  const [generating, setGenerating] = useState(false);
  const [testMessage, setTestMessage] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TriggerTestResult | null>(null);
  const [refinements, setRefinements] = useState<Refinements>({
    also_when: [],
    except_when: [],
    not_confuse_with: [],
  });
  const [showRefinements, setShowRefinements] = useState(false);

  const addChip = (key: keyof Refinements, val: string) =>
    setRefinements((r) => ({ ...r, [key]: [...r[key], val] }));

  const removeChip = (key: keyof Refinements, idx: number) =>
    setRefinements((r) => ({ ...r, [key]: r[key].filter((_, i) => i !== idx) }));

  const handleGenerate = async () => {
    if (!flowId || !description) {
      addToast('Save step 1 first or add a description to the flow', 'error');
      return;
    }
    setGenerating(true);
    try {
      const hasRefinements =
        refinements.also_when.length > 0 ||
        refinements.except_when.length > 0 ||
        refinements.not_confuse_with.length > 0;

      const res = await flowsApi.generateTrigger(
        projectId,
        flowId,
        description,
        hasRefinements ? refinements : undefined
      );
      setValue('trigger_prompt', res.trigger_prompt);
      addToast('Trigger generated', 'success');
    } catch {
      addToast('Error generating trigger', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleTest = async () => {
    if (!flowId || !testMessage.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await flowsApi.testTrigger(projectId, flowId, testMessage);
      setTestResult(res);
    } catch {
      addToast('Error testing trigger', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Trigger prompt textarea */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <Label>Trigger prompt</Label>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={generating}
            onClick={handleGenerate}
          >
            <Sparkles size={13} />
            Generate with AI
          </Button>
        </div>
        <Textarea
          rows={6}
          placeholder="Activate this flow when the user wants to search for properties..."
          {...register('trigger_prompt')}
        />
        <p className="text-xs text-slate-500 mt-1">
          Instruction used by the classifier to decide whether this flow applies to the user's message.
        </p>
      </div>

      {/* Refinements section */}
      <div className="rounded-xl border border-slate-600 bg-slate-700/20 p-4 space-y-4">
        <button
          type="button"
          onClick={() => setShowRefinements((s) => !s)}
          className="flex items-center gap-2 text-sm text-slate-300 hover:text-slate-100 transition-colors w-full text-left"
        >
          <span className="text-slate-500">{showRefinements ? '▾' : '▸'}</span>
          Refine with suggestions
        </button>

        {showRefinements && (
          <div className="space-y-4">
            <ChipGroup
              label="Also when..."
              items={refinements.also_when}
              onAdd={(v) => addChip('also_when', v)}
              onRemove={(i) => removeChip('also_when', i)}
              placeholder="the user asks about price..."
            />
            <ChipGroup
              label="Except when..."
              items={refinements.except_when}
              onAdd={(v) => addChip('except_when', v)}
              onRemove={(i) => removeChip('except_when', i)}
              placeholder="there is already an active flow..."
            />
            <ChipGroup
              label="Do not confuse with..."
              items={refinements.not_confuse_with}
              onAdd={(v) => addChip('not_confuse_with', v)}
              onRemove={(i) => removeChip('not_confuse_with', i)}
              placeholder="rental price inquiry..."
            />
            <p className="text-xs text-slate-500">
              Press Enter or + to add each chip. They are included when generating the trigger.
            </p>
          </div>
        )}
      </div>

      {/* Test section */}
      <div className="rounded-xl border border-slate-600 bg-slate-700/30 p-4 space-y-3">
        <p className="text-sm font-medium text-slate-300 flex items-center gap-2">
          <Play size={14} />
          Test trigger
        </p>

        <div className="flex gap-2">
          <input
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleTest()}
            placeholder="Type an example message..."
            className="flex-1 rounded-lg border border-slate-600 bg-slate-800 text-sm text-slate-100
                       px-3 py-2 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={testing}
            disabled={!testMessage.trim() || !flowId}
            onClick={handleTest}
          >
            {testing ? <Loader2 size={13} className="animate-spin" /> : 'Test'}
          </Button>
        </div>

        {!flowId && (
          <p className="text-xs text-amber-400">
            Save step 1 first to test the trigger.
          </p>
        )}

        {testResult && (
          <div
            className={`flex items-start gap-2.5 rounded-lg p-3 text-sm border ${
              testResult.matched
                ? 'bg-green-900/20 border-green-800/50'
                : 'bg-red-900/20 border-red-800/50'
            }`}
          >
            {testResult.matched ? (
              <CheckCircle size={15} className="text-green-400 flex-shrink-0 mt-0.5" />
            ) : (
              <XCircle size={15} className="text-red-400 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={testResult.matched ? 'text-green-300' : 'text-red-300'}>
                  {testResult.matched ? 'Matches this flow' : 'Does not match this flow'}
                </span>
                <Badge variant={CONFIDENCE_BADGE[testResult.confidence]}>
                  {testResult.confidence}
                </Badge>
              </div>
              <p className="text-xs text-slate-400">{testResult.reason}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
