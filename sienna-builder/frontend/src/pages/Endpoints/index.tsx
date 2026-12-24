import { useState } from 'react';
import { Plus, Trash2, Edit2, Search, Star } from 'lucide-react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import { FormError } from '../../components/ui/FormError';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { useApiGet, useApiSend } from '../../api/config/customHooks';
import { projectsApi } from '../../api/urls/projects';
import { analyticsApi } from '../../api/urls/analytics';
import { useProjectStore } from '../../store/useProjectStore';
import { useToastStore } from '../../store/useToastStore';
import { ExternalEndpoint } from '../../types';
import { DiscoveredField } from '../../api/urls/endpoints';
import { cn } from '../../lib/utils/cn';

const fieldSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(['string', 'number', 'boolean']),
  required: z.boolean(),
});

const endpointSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  method: z.enum(['GET', 'POST']),
  category: z.enum(['request', 'response']).default('request'),
  params_type: z.enum(['query', 'path']).optional(),
  headers: z.array(z.object({ key: z.string(), value: z.string() })).default([]),
  fields: z.array(fieldSchema).default([]),
});

type EndpointForm = z.infer<typeof endpointSchema>;

const METHOD_COLORS: Record<string, string> = {
  GET: 'info', POST: 'success',
};

export function Endpoints() {
  const { projectId } = useProjectStore();
  const addToast = useToastStore((s) => s.add);
  const [editing, setEditing] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [discoveredFields, setDiscoveredFields] = useState<DiscoveredField[]>([]);

  const { data: project } = useApiGet(
    ['project', projectId],
    () => projectsApi.get(projectId),
    { enabled: !!projectId }
  );

  const { register, handleSubmit, reset, control, watch, formState: { errors } } =
    useForm<EndpointForm>({
      resolver: zodResolver(endpointSchema),
      defaultValues: { method: 'GET', headers: [], fields: [] },
    });

  const { fields: headerFields, append: addHeader, remove: removeHeader } = useFieldArray({
    control,
    name: 'headers',
  });

  const { fields: paramFields, append: addField, remove: removeField, replace: replaceFields } =
    useFieldArray({ control, name: 'fields' });

  const { mutate: saveEndpoint, isPending: saving } = useApiSend(
    (data: EndpointForm) => {
      const dto = {
        name: data.name,
        url: data.url,
        method: data.method,
        category: data.category,
        params_type: data.params_type,
        headers: Object.fromEntries((data.headers ?? []).map(({ key, value }) => [key, value])),
        fields: data.fields,
      };
      return editing === 'new'
        ? projectsApi.addEndpoint(projectId, dto)
        : projectsApi.updateEndpoint(projectId, editing as string, dto);
    },
    [['project', projectId]],
    {},
    () => {
      setEditing(null);
      addToast(editing === 'new' ? 'Endpoint creado' : 'Endpoint actualizado', 'success');
    }
  );

  const { mutate: deleteEndpoint } = useApiSend(
    (endpointId: string) => projectsApi.deleteEndpoint(projectId, endpointId),
    [['project', projectId]],
    {},
    () => addToast('Endpoint eliminado', 'success')
  );

  const { mutate: setDefault, isPending: settingDefault } = useApiSend(
    ({ endpointId, makeDefault }: { endpointId: string; makeDefault: boolean }) =>
      projectsApi.setDefaultEndpoint(projectId, makeDefault ? endpointId : null),
    [['project', projectId]],
    {},
    () => addToast('Endpoint por defecto actualizado', 'success')
  );

  const handleEdit = (ep: ExternalEndpoint) => {
    setEditing(ep._id);
    setDiscoveredFields([]);
    reset({
      name: ep.name,
      url: ep.url,
      method: ep.method,
      category: ep.category ?? 'request',
      params_type: ep.params_type,
      headers: Object.entries(ep.headers ?? {}).map(([key, value]) => ({ key, value })),
      fields: ep.fields ?? [],
    });
  };

  const handleNew = () => {
    setEditing('new');
    setDiscoveredFields([]);
    reset({ method: 'GET', category: 'request', headers: [], fields: [] });
  };

  const handleDiscover = async () => {
    if (editing === 'new' || editing === null) return;
    setDiscovering(true);
    try {
      const result = await analyticsApi.discoverEndpoint(projectId, editing);
      setDiscoveredFields(result.fields);
      addToast(`${result.fields.length} campos detectados`, 'success');
    } catch {
      addToast('Error al descubrir campos', 'error');
    } finally {
      setDiscovering(false);
    }
  };

  const importDiscovered = () => {
    replaceFields(
      discoveredFields.map((f) => ({
        name: f.name,
        label: f.name,
        type: (['string', 'number', 'boolean'].includes(f.type) ? f.type : 'string') as 'string' | 'number' | 'boolean',
        required: false,
      }))
    );
    setDiscoveredFields([]);
    addToast('Campos importados', 'success');
  };

  const onSubmit = (data: EndpointForm) => saveEndpoint(data);

  if (!projectId) return <p className="p-6 text-text-muted">Selecciona un proyecto primero.</p>;

  const endpoints = project?.external_endpoints ?? [];

  return (
    <div className="p-6 space-y-6">
      {/* Header with editorial style */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-1 h-8 bg-accent" />
            <span className="ds-sec-label text-xs">— Integration</span>
          </div>
          <h1 className="ds-display text-h2">Endpoints</h1>
        </div>
        <Button onClick={handleNew} size="sm">
          <Plus size={14} />
          Nuevo endpoint
        </Button>
      </div>

      {/* List */}
      {endpoints.length === 0 && editing !== 'new' ? (
        <div className="flex flex-col items-center gap-3 py-16 text-text-muted-2">
          <Search size={40} strokeWidth={1.5} />
          <p className="text-sm">Sin endpoints configurados</p>
          <button onClick={handleNew} className="text-sm text-accent hover:text-accent-55 transition-colors duration-200">
            Agregar el primero
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {endpoints.map((ep) => (
            <li
              key={ep._id}
              className={cn(
                'flex items-center justify-between rounded-xl border px-4 py-3 transition-colors duration-200',
                editing === ep._id
                  ? 'border-accent bg-accent/10'
                  : 'border-border bg-surface hover:border-accent-55'
              )}
            >
              <div className="flex items-center gap-3">
                <Badge variant={METHOD_COLORS[ep.method] as 'info' | 'success' | 'warning' | 'danger'}>
                  {ep.method}
                </Badge>
                <div>
                  <p className="text-sm font-medium text-text">{ep.name}</p>
                  <p className="text-xs text-text-faint font-mono">{ep.url}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="ghost">{ep.fields?.length ?? 0} campos</Badge>
                {project?.default_endpoint_id === ep._id && (
                  <Badge variant="accent"><Star size={10} className="inline mr-1" />defecto</Badge>
                )}
                <button
                  onClick={() =>
                    setDefault({
                      endpointId: ep._id,
                      makeDefault: project?.default_endpoint_id !== ep._id,
                    })
                  }
                  disabled={settingDefault}
                  className={cn(
                    'p-1.5 rounded-md transition-colors duration-200',
                    project?.default_endpoint_id === ep._id
                      ? 'text-accent hover:text-accent-55'
                      : 'text-text-muted-2 hover:text-accent hover:bg-bg'
                  )}
                  aria-label={`Marcar como defecto ${ep.name}`}
                  title="Marcar como endpoint por defecto"
                >
                  <Star size={14} />
                </button>
                <button
                  onClick={() => handleEdit(ep)}
                  className="p-1.5 rounded-md text-text-muted-2 hover:bg-bg hover:text-text transition-colors duration-200"
                  aria-label={`Editar endpoint ${ep.name}`}
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => deleteEndpoint(ep._id)}
                  className="p-1.5 rounded-md text-text-muted-2 hover:bg-red-900/20 hover:text-red-400 transition-colors duration-200"
                  aria-label={`Eliminar endpoint ${ep.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Form panel */}
      {editing !== null && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="ds-card rounded-xl p-5 space-y-4"
        >
          <h2 className="ds-display text-sm">
            {editing === 'new' ? 'Nuevo endpoint' : 'Editar endpoint'}
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Nombre</Label>
              <Input placeholder="Búsqueda de propiedades" {...register('name')} error={!!errors.name} />
              <FormError>{errors.name?.message}</FormError>
            </div>
            <div>
              <Label>Método</Label>
              <Select {...register('method')}>
                <option value="GET">GET</option>
                <option value="POST">POST</option>
              </Select>
            </div>
          </div>

          {/* Category - only for GET */}
          {watch('method') === 'GET' && (
            <div>
              <Label>Categoría</Label>
              <Select {...register('category')}>
                <option value="request">Request (Parámetros)</option>
                <option value="response">Response (Templates)</option>
              </Select>
              <p className="text-xs text-text-faint mt-1">
                {watch('category') === 'request'
                  ? 'Este endpoint se usará para recolectar datos del usuario en el paso de Parámetros.'
                  : 'Este endpoint se usará para enviar resultados después de completar el flujo (paso de Templates).'}
              </p>
            </div>
          )}

          {/* Params_type - only for GET + request */}
          {watch('method') === 'GET' && watch('category') === 'request' && (
            <div>
              <Label>Tipo de parámetros</Label>
              <Select {...register('params_type')}>
                <option value="query">Query params (?name=jose)</option>
                <option value="path">Path params (/users/:name)</option>
              </Select>
              <p className="text-xs text-text-faint mt-1">
                {watch('params_type') === 'query'
                  ? 'Los parámetros se envían en la URL como ?param=value (ej: /search?city=Alajuela)'
                  : 'Los parámetros se reemplazan en la URL (ej: /users/:userId → /users/123)'}
              </p>
              <FormError>{errors.params_type?.message}</FormError>
            </div>
          )}

          <div>
            <Label>URL</Label>
            <Input placeholder="https://api.example.com/properties" {...register('url')} error={!!errors.url} />
            <FormError>{errors.url?.message}</FormError>
          </div>

          {/* Headers */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <Label>Headers</Label>
              <button
                type="button"
                onClick={() => addHeader({ key: '', value: '' })}
                className="text-xs text-accent hover:text-accent-55 transition-colors duration-200"
              >
                + Agregar
              </button>
            </div>
            {headerFields.map((f, i) => (
              <div key={f.id} className="flex gap-2 mb-2">
                <Input placeholder="Authorization" {...register(`headers.${i}.key`)} />
                <Input placeholder="Bearer token..." {...register(`headers.${i}.value`)} />
                <button type="button" onClick={() => removeHeader(i)} className="text-text-muted-2 hover:text-red-400 transition-colors duration-200">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          {/* Fields */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <Label>Campos</Label>
              <div className="flex gap-2">
                {editing !== 'new' && (
                  <button
                    type="button"
                    onClick={handleDiscover}
                    disabled={discovering}
                    className="text-xs text-amber-300 hover:text-amber-200 transition-colors duration-200 disabled:opacity-50"
                  >
                    {discovering ? 'Descubriendo...' : '⚡ Discover'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => addField({ name: '', label: '', type: 'string', required: false })}
                  className="text-xs text-accent hover:text-accent-55 transition-colors duration-200"
                >
                  + Agregar
                </button>
              </div>
            </div>

            {discoveredFields.length > 0 && (
              <div className="mb-3 p-3 rounded-lg bg-amber-900/20 border border-amber-700/50">
                <p className="text-xs text-amber-300 mb-2">
                  Campos detectados ({discoveredFields.length}):
                </p>
                <div className="flex flex-wrap gap-1 mb-2">
                  {discoveredFields.map((f) => (
                    <Badge key={f.path} variant="warning">{f.name} ({f.type})</Badge>
                  ))}
                </div>
                <button type="button" onClick={importDiscovered} className="text-xs text-amber-300 hover:text-amber-200 transition-colors duration-200">
                  Importar todos
                </button>
              </div>
            )}

            {paramFields.map((f, i) => (
              <div key={f.id} className="flex gap-2 mb-2 items-start">
                <Input placeholder="param_name" {...register(`fields.${i}.name`)} />
                <Input placeholder="Pregunta al usuario" {...register(`fields.${i}.label`)} />
                <Select {...register(`fields.${i}.type`)} className="w-28">
                  <option value="string">string</option>
                  <option value="number">number</option>
                  <option value="boolean">boolean</option>
                </Select>
                <label className="flex items-center gap-1 text-xs text-text-muted-2 whitespace-nowrap pt-2">
                  <input type="checkbox" {...register(`fields.${i}.required`)} className="rounded" />
                  required
                </label>
                <button type="button" onClick={() => removeField(i)} className="text-text-muted-2 hover:text-red-400 transition-colors duration-200 pt-1">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={saving}>Guardar</Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
          </div>
        </form>
      )}
    </div>
  );
}
