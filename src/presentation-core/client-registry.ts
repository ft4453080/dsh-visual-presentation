/**
 * Presentation Core — Client-side renderer registry.
 *
 * Business extensions register their Native React renderer here.
 * The VisualBlockView dispatches to registered renderers without
 * knowing any business-specific type.
 */

import type { ReactNode } from 'react'

type PresentationRenderer = (data: unknown) => ReactNode

const registry = new Map<string, PresentationRenderer>()

/**
 * Register a Native React renderer for a presentation type.
 * Type parameter T narrows the data type at registration time.
 * Throws on duplicate registration.
 */
export function registerPresentationRenderer<T>(
  type: string,
  render: (data: T) => ReactNode,
): void {
  if (registry.has(type)) {
    throw new Error(`Presentation renderer for '${type}' is already registered`)
  }
  registry.set(type, render as PresentationRenderer)
}

/** Look up the renderer for a type. Returns undefined for unknown types. */
export function getPresentationRenderer(type: string): PresentationRenderer | undefined {
  return registry.get(type)
}

/** Check whether a renderer is registered for the given type. */
export function hasPresentationRenderer(type: string): boolean {
  return registry.has(type)
}

/** Return all registered type strings. */
export function registeredRendererTypes(): string[] {
  return [...registry.keys()]
}

/** Reset the registry — for testing only. */
export function _resetRendererRegistry(): void {
  registry.clear()
}
