import { UseFormReturn } from 'react-hook-form';
import { Input } from '../../../components/ui/Input';
import { Textarea } from '../../../components/ui/Textarea';
import { Label } from '../../../components/ui/Label';
import { FormError } from '../../../components/ui/FormError';
import { WizardData } from '../FlowWizard';

interface StepInfoProps {
  form: UseFormReturn<WizardData>;
}

export function StepInfo({ form }: StepInfoProps) {
  const { register, formState: { errors } } = form;

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="name">Flow name</Label>
        <Input
          id="name"
          placeholder="Property search"
          {...register('name')}
          error={!!errors.name}
        />
        <FormError>{errors.name?.message}</FormError>
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          rows={3}
          placeholder="This flow searches for properties based on location and bedrooms..."
          {...register('description')}
          error={!!errors.description}
        />
        <FormError>{errors.description?.message}</FormError>
        <p className="text-xs text-slate-500 mt-1">
          Will be used in the next step to generate the trigger prompt with AI.
        </p>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex-1">
          <Label htmlFor="priority">Priority</Label>
          <Input
            id="priority"
            type="number"
            {...register('priority', { valueAsNumber: true })}
          />
          <p className="text-xs text-slate-500 mt-1">Lower number = higher priority.</p>
        </div>

        <div className="flex items-center gap-2 pt-5">
          <input
            id="active"
            type="checkbox"
            {...register('active')}
            className="w-4 h-4 rounded accent-blue-500"
          />
          <Label htmlFor="active" className="mb-0 cursor-pointer">
            Active flow
          </Label>
        </div>
      </div>
    </div>
  );
}
