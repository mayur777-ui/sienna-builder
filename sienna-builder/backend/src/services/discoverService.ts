import axios, { AxiosRequestConfig } from 'axios';

export interface DiscoveredField {
  name: string;
  path: string;
  type: string;
  example: unknown;
  isArrayItem?: boolean;
}

export interface DiscoverOptions {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
}

export async function discoverEndpointFields(
  opts: DiscoverOptions
): Promise<DiscoveredField[]> {
  const { url, method = 'GET', headers = {}, body } = opts;

  const config: AxiosRequestConfig = {
    method: method.toLowerCase() as 'get' | 'post',
    url,
    headers,
    timeout: 10_000,
  };

  if (method === 'POST' && body) {
    config.data = body;
  }

  const response = await axios(config);
  return analyzeResponse(response.data);
}

function analyzeResponse(data: unknown): DiscoveredField[] {
  if (Array.isArray(data)) {
    const fields: DiscoveredField[] = [
      { name: 'items', path: 'items', type: 'array', example: `[${data.length} items]` },
    ];
    if (data.length > 0 && typeof data[0] === 'object' && data[0] !== null) {
      const innerFields = flattenObject(data[0] as Record<string, unknown>);
      fields.push(...innerFields.map((f) => ({ ...f, isArrayItem: true })));
    }
    return fields;
  }

  if (typeof data === 'object' && data !== null) {
    return flattenObject(data as Record<string, unknown>);
  }

  return [{ name: 'result', path: 'result', type: typeof data, example: data }];
}

function flattenObject(
  obj: Record<string, unknown>,
  prefix = '',
  depth = 0
): DiscoveredField[] {
  const MAX_DEPTH = 2;

  return Object.entries(obj).flatMap(([key, val]) => {
    const path = prefix ? `${prefix}.${key}` : key;

    if (Array.isArray(val)) {
      const subFields: DiscoveredField[] =
        depth < MAX_DEPTH && val.length > 0 && typeof val[0] === 'object' && val[0] !== null
          ? flattenObject(val[0] as Record<string, unknown>, path, depth + 1).map((f) => ({
              ...f,
              isArrayItem: true,
            }))
          : [];
      return [
        { name: key, path, type: 'array', example: `[${val.length} items]` },
        ...subFields,
      ];
    }

    if (typeof val === 'object' && val !== null) {
      const nested =
        depth < MAX_DEPTH
          ? flattenObject(val as Record<string, unknown>, path, depth + 1)
          : [];
      return [
        { name: key, path, type: 'object', example: JSON.stringify(val).slice(0, 60) },
        ...nested,
      ];
    }

    return [{ name: key, path, type: typeof val, example: val }];
  });
}
