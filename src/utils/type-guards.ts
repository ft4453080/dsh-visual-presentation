/** Shared runtime type narrowing helpers. */

export function isString(v: unknown): v is string {
  return typeof v === 'string'
}

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function isArray(v: unknown): v is unknown[] {
  return Array.isArray(v)
}
