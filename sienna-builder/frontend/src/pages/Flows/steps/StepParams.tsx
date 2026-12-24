import { useState } from 'react';
import { useFieldArray, UseFormReturn } from 'react-hook-form';
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Select } from '../../../components/ui/Select';
import { WizardData } from '../FlowWizard';
import { useApiGet } from '../../../api/config/customHooks';
import { projectsApi } from '../../../api/urls/projects';
import { useProjectStore } from '../../../store/useProjectStore';
import { ExternalEndpoint } from '../../../types';
import { cn } from '../../../lib/utils/cn';

interface StepParamsProps {
  form: UseFormReturn<WizardData>;
}

const SOURCE_LABELS: Record<string, string> = {
  user_input: 'Parámetro de búsqueda',
  static: 'Dato estático (fijo)',
  context: 'Del contexto (sesión)',
  ignore: 'Ignorar',
};

export function StepParams({ form }: StepParamsProps) {
  const { projectId } = useProjectStore();
  const { register, control, watch } = form;
  const [expanded, setExpanded] = useState<number | null>(null);

  const { data: project } = useApiGet(
    ['project', projectId],
    () => projectsApi.get(projectId),
    { enabled: !!projectId }
  );

  const { fields, append, remove } = useFieldArray({ control, name: 'param_mapping' });

  // Filter only request endpoints (for collecting data)
  // Include: category='request' OR method='POST' (POST is always request)
  const endpoints: ExternalEndpoint[] = project?.external_endpoints
    ?.filter(ep => ep.category === 'request' || ep.method === 'POST')
    ?? [];
  const selectedEndpointId = watch('endpoint_id');

  const defaultEndpointId = project?.default_endpoint_id;

  const addParam = () => {
    append({
      param_name: '',
      field_label: '',
      required: true,
      type: 'string',
      source: 'user_input',
      static_value: '',
      missing_message: '',
    });
    setExpanded(fields.length);
  };

  const removeParam = (i: number) => {
    remove(i);
    // Keep the expanded panel aligned after rows shift up.
    setExpanded((cur) => (cur === null ? null : cur === i ? null : cur > i ? cur - 1 : cur));
  };

  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor="endpoint_id">Endpoint externo (opcional)</Label>
        <Select id="endpoint_id" {...register('endpoint_id')}>
          <option value="">Sin endpoint — flujo de texto simple</option>
          {endpoints.map((ep) => (
            <option key={ep._id} value={ep._id}>
              {ep.name} ({ep.method}
              {ep.method === 'GET' && ep.params_type ? ` [${ep.params_type}]` : ''}
              ){ep._id === defaultEndpointId ? ' ★' : ''}
            </option>
          ))}
        </Select>
        <p className="text-xs text-slate-500 mt-1">
          Si seleccionas un endpoint, el flujo recolectará parámetros y llamará esa API.
          {endpoints.length === 0 && (project?.external_endpoints?.length ?? 0) > 0 && (
            <span className="text-amber-400"> No hay endpoints de tipo request disponibles.</span>
          )}
        </p>
      </div>

      {selectedEndpointId && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <Label>Mapeo de parámetros</Label>
            <button
              type="button"
              onClick={addParam}
              className="text-xs text-blue-400 hover:underline flex items-center gap-1"
            >
              <Plus size={11} />
              Agregar parámetro
            </button>
          </div>

          {fields.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center border border-dashed border-slate-700 rounded-lg">
              Sin parámetros — el endpoint se llamará sin datos del usuario
            </p>
          ) : (
            <div className="space-y-2">
              {fields.map((f, i) => {
                const source = watch(`param_mapping.${i}.source`);
                const isExpanded = expanded === i;

                return (
                  <div
                    key={f.id}
                    className={cn(
                      'rounded-xl border transition-colors',
                      isExpanded ? 'border-slate-500 bg-slate-800/80' : 'border-slate-700 bg-slate-800'
                    )}
                  >
                    {/* Collapsed row */}
                    <div className="flex items-center gap-2 p-3">
                      <div className="flex-1 grid grid-cols-[1fr_1fr_100px] gap-2">
                        <Input
                          placeholder="param_name"
                          {...register(`param_mapping.${i}.param_name`)}
                          className="text-xs py-1.5"
                        />
                        <Input
                          placeholder="Pregunta al usuario"
                          {...register(`param_mapping.${i}.field_label`)}
                          className="text-xs py-1.5"
                        />
                        <Select
                          {...register(`param_mapping.${i}.source`)}
                          className="text-xs py-1.5"
                        >
                          <option value="user_input">Búsqueda</option>
                          <option value="static">Estático</option>
                          <option value="context">Contexto</option>
                          <option value="ignore">Ignorar</option>
                        </Select>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpanded(isExpanded ? null : i)}
                        className="p-1.5 text-slate-400 hover:text-slate-200 transition-colors"
                        aria-label={isExpanded ? 'Colapsar' : 'Expandir opciones'}
                      >
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => removeParam(i)}
                        className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
                        aria-label="Eliminar parámetro"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {/* Expanded options */}
                    {isExpanded && (
                      <div className="px-3 pb-3 space-y-3 border-t border-slate-700 pt-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label className="text-xs">Tipo de dato</Label>
                            <Select {...register(`param_mapping.${i}.type`)} className="text-xs py-1.5">
                              <option value="string">string</option>
                              <option value="number">number</option>
                              <option value="boolean">boolean</option>
                              <option value="array">array (string[])</option>
                            </Select>
                            {watch(`param_mapping.${i}.type`) === 'array' && (
                              <p className="text-xs text-blue-300/80 mt-1">
                                • GET (query): Se convierte a "pool,gym"
                                • POST (body): Se envía como ["pool", "gym"]
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 pt-5">
                            <input
                              type="checkbox"
                              {...register(`param_mapping.${i}.required`)}
                              className="w-4 h-4 rounded accent-blue-500"
                              id={`required-${i}`}
                            />
                            <label htmlFor={`required-${i}`} className="text-xs text-slate-300 cursor-pointer">
                              Requerido
                            </label>
                          </div>
                        </div>

                        {source === 'static' && (
                          <div>
                            <Label className="text-xs">Valor estático</Label>
                            <Input
                              placeholder="Valor fijo que se enviará siempre"
                              {...register(`param_mapping.${i}.static_value`)}
                              className="text-xs py-1.5"
                            />
                          </div>
                        )}

                        {source !== 'ignore' && source !== 'static' && (
                          <div>
                            <Label className="text-xs">Mensaje cuando falta este dato</Label>
                            <Input
                              placeholder={`¿Cuál es el valor de ${watch(`param_mapping.${i}.param_name`) || 'este campo'}?`}
                              {...register(`param_mapping.${i}.missing_message`)}
                              className="text-xs py-1.5"
                            />
                            <p className="text-xs text-slate-500 mt-0.5">
                              Si vacío, se usa la "Pregunta al usuario". Permite personalizar el mensaje del bot.
                            </p>
                          </div>
                        )}

                        <p className="text-xs text-slate-500">
                          <strong className="text-slate-400">
                            {SOURCE_LABELS[source]}:
                          </strong>{' '}
                          {source === 'user_input' && (
                            <>
                              Se extrae del mensaje del usuario con IA.
                              {watch(`param_mapping.${i}.type`) === 'array' && (
                                <span className="text-blue-300/80">
                                  {' '}→ Si el usuario dice "pool, gym y wifi", la IA extraerá: <code className="text-xs bg-slate-700 px-1">["pool", "gym", "wifi"]</code>
                                </span>
                              )}
                            </>
                          )}
                          {source === 'static' && 'Siempre se envía con el valor fijo definido arriba.'}
                          {source === 'context' && 'Se hereda del contexto de la sesión.'}
                          {source === 'ignore' && 'No se incluye en la llamada al endpoint.'}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
