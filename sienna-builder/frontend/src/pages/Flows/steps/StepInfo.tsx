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
        <Label htmlFor="name">Nombre del flujo</Label>
        <Input
          id="name"
          placeholder="Búsqueda de propiedades"
          {...register('name')}
          error={!!errors.name}
        />
        <FormError>{errors.name?.message}</FormError>
      </div>

      <div>
        <Label htmlFor="description">Descripción</Label>
        <Textarea
          id="description"
          rows={3}
          placeholder="Este flujo permite buscar propiedades según ubicación y habitaciones..."
          {...register('description')}
          error={!!errors.description}
        />
        <FormError>{errors.description?.message}</FormError>
        <p className="text-xs text-slate-500 mt-1">
          Se usará en el paso siguiente para generar el trigger prompt con IA.
        </p>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex-1">
          <Label htmlFor="priority">Prioridad</Label>
          <Input
            id="priority"
            type="number"
            {...register('priority', { valueAsNumber: true })}
          />
          <p className="text-xs text-slate-500 mt-1">Menor número = mayor prioridad.</p>
        </div>

        <div className="flex items-center gap-2 pt-5">
          <input
            id="active"
            type="checkbox"
            {...register('active')}
            className="w-4 h-4 rounded accent-blue-500"
          />
          <Label htmlFor="active" className="mb-0 cursor-pointer">
            Flujo activo
          </Label>
        </div>
      </div>
    </div>
  );
}
