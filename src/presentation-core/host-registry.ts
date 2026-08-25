/**
 * Presentation Core — Host-side type + validator registry.
 *
 * Business extensions register their presentation type and validator here.
 * Core never imports business modules; it only stores and invokes registered validators.
 */

type Validator = (data: unknown) => unknown

const registry = new Map<string, Validator>()

/** Register a presentation type with its validator. Throws on duplicate registration. */
export function registerPresentationType<T>(
  type: string,
  validate: (data: unknown) => T,
): void {
  if (registry.has(type)) {
    throw new Error(`Presentation type '${type}' is already registered`)
  }
  registry.set(type, validate as Validator)
}

/** Validate data against the registered validator for the given type. */
export function validatePresentationData(type: string, data: unknown): unknown {
  const validate = registry.get(type)
  if (!validate) {
    throw new Error(`Presentation type '${type}' is not registered`)
  }
  return validate(data)
}

/** Check whether a type has been registered. */
export function hasPresentationType(type: string): boolean {
  return registry.has(type)
}

/** Return all registered type strings. */
export function registeredPresentationTypes(): string[] {
  return [...registry.keys()]
}

/** Reset the registry — for testing only. */
export function _resetPresentationTypeRegistry(): void {
  registry.clear()
}
