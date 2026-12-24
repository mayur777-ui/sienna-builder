// Re-exports and types for endpoints (part of projects API)
export interface DiscoveredField {
  name: string;
  path: string;
  type: string;
  example: unknown;
  isArrayItem?: boolean;
}
