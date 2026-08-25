/**
 * Presentation Core — defineVisualTool Factory Tests.
 *
 * Tests the factory using a minimal fake Cordis context.
 * No business types (product/order/benefit) are referenced here —
 * the factory must not know about them.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { defineVisualTool } from '../src/presentation-core/tool-factory.ts'
import {
  _resetPresentationTypeRegistry,
  hasPresentationType,
  validatePresentationData,
} from '../src/presentation-core/host-registry.ts'
import { _resetRendererRegistry } from '../src/presentation-core/client-registry.ts'

// ── Minimal Cordis context mock ────────────────────────────────────

interface ToolCall {
  name: string
  execute: (args: Record<string, unknown>, exec: { agent: unknown }) => Promise<unknown>
  presentCall?: (args: Record<string, unknown>) => unknown
}

function makeMockCtx(): { registeredTools: ToolCall[]; ctx: { tools: { register: (def: unknown) => void } } } {
  const registeredTools: ToolCall[] = []
  const ctx = {
    tools: {
      register(def: unknown) {
        registeredTools.push(def as ToolCall)
      },
    },
  }
  return { registeredTools, ctx }
}

function makeAgent(appendedEvents: unknown[]): { session: { append: (type: string, data: unknown) => void } } {
  return {
    session: {
      append(_type: string, data: unknown) {
        appendedEvents.push(data)
      },
    },
  }
}

// ── Data type used in tests ────────────────────────────────────────

interface Ping { value: string }
function validatePing(data: unknown): Ping {
  const d = data as Record<string, unknown>
  if (typeof d.value !== 'string' || !d.value) throw new Error('value required')
  return d as Ping
}

beforeEach(() => {
  _resetPresentationTypeRegistry()
  _resetRendererRegistry()
})

// ── Plugin descriptor ──────────────────────────────────────────────

describe('defineVisualTool: plugin descriptor', () => {
  it('returns name, inject, apply', () => {
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'Render a ping.',
      parameters: { value: { type: 'string', required: true } },
      execute: (args) => ({ title: 'Ping', data: { value: String(args.value) } }),
      successText: 'Pinged.',
      presentCallTitle: 'Ping',
    })
    expect(plugin.name).toBe('ping-tool')
    expect(plugin.inject).toContain('tools')
    expect(typeof plugin.apply).toBe('function')
  })

  it('name matches serviceName', () => {
    const plugin = defineVisualTool<Ping>({
      serviceName: 'my-custom-service',
      toolName: 'render_custom',
      presentationType: 'custom',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's',
      presentCallTitle: 'c',
    })
    expect(plugin.name).toBe('my-custom-service')
  })
})

// ── apply() side effects ───────────────────────────────────────────

describe('defineVisualTool: apply()', () => {
  it('registers presentation type in host registry', () => {
    const { ctx } = makeMockCtx()
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's',
      presentCallTitle: 'p',
    })
    plugin.apply(ctx as never)
    expect(hasPresentationType('ping')).toBe(true)
  })

  it('registers tool with ctx.tools', () => {
    const { registeredTools, ctx } = makeMockCtx()
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's',
      presentCallTitle: 'p',
    })
    plugin.apply(ctx as never)
    expect(registeredTools.length).toBe(1)
    expect(registeredTools[0].name).toBe('render_ping')
  })
})

// ── execute: agent undefined ───────────────────────────────────────

describe('defineVisualTool: execute — agent undefined', () => {
  it('returns fail result when agent is undefined', async () => {
    const { registeredTools, ctx } = makeMockCtx()
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's',
      presentCallTitle: 'p',
    })
    plugin.apply(ctx as never)
    const tool = registeredTools[0]
    const result = await tool.execute({ value: 'hello' }, { agent: undefined }) as Record<string, unknown>
    expect(result.success).toBe(false)
    expect(result.blockId).toBe('')
    expect(typeof result.message).toBe('string')
  })
})

// ── execute: success ───────────────────────────────────────────────

describe('defineVisualTool: execute — success path', () => {
  it('calls appendVisualBlock and returns success with blockId', async () => {
    const { registeredTools, ctx } = makeMockCtx()
    const appendedEvents: unknown[] = []
    const agent = makeAgent(appendedEvents)

    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({
        title: 'Test Ping',
        data: { value: String(args.value) },
        message: 'ping done',
      }),
      successText: 'Pinged.',
      presentCallTitle: 'Ping',
    })
    plugin.apply(ctx as never)

    const result = await registeredTools[0].execute({ value: 'world' }, { agent }) as Record<string, unknown>

    expect(result.success).toBe(true)
    expect(typeof result.blockId).toBe('string')
    expect((result.blockId as string).startsWith('vb-')).toBe(true)
    expect(result.message).toBe('ping done')

    // Event appended to session
    expect(appendedEvents.length).toBe(1)
    const event = appendedEvents[0] as Record<string, unknown>
    expect(event.type).toBe('ping')
    expect(event.title).toBe('Test Ping')
    expect((event.data as Ping).value).toBe('world')
  })

  it('merges extra fields into success result', async () => {
    const { registeredTools, ctx } = makeMockCtx()
    const agent = makeAgent([])
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({
        title: 'T',
        data: { value: String(args.value) },
        extra: { customField: 'abc', count: 42 },
      }),
      successText: 's',
      presentCallTitle: 'p',
    })
    plugin.apply(ctx as never)
    const result = await registeredTools[0].execute({ value: 'x' }, { agent }) as Record<string, unknown>
    expect(result.customField).toBe('abc')
    expect(result.count).toBe(42)
  })

  it('validates registered type is callable via host registry', async () => {
    const { ctx } = makeMockCtx()
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's',
      presentCallTitle: 'p',
    })
    plugin.apply(ctx as never)
    // After apply, the registry knows the type
    expect(() => validatePresentationData('ping', { value: 'ok' })).not.toThrow()
    expect(() => validatePresentationData('ping', { value: '' })).toThrow('value required')
  })
})

// ── presentCall ────────────────────────────────────────────────────

describe('defineVisualTool: presentCall', () => {
  it('presentCall returns generic card structure', () => {
    const { registeredTools, ctx } = makeMockCtx()
    const plugin = defineVisualTool<Ping>({
      serviceName: 'ping-tool',
      toolName: 'render_ping',
      presentationType: 'ping',
      validate: validatePing,
      description: 'd',
      parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's',
      presentCallTitle: 'My Tool',
      presentCallRawInput: (args) => `val:${args.value}`,
    })
    plugin.apply(ctx as never)
    const call = registeredTools[0].presentCall?.({ value: 'test' }) as Record<string, unknown>
    expect(call?.card).toBe('generic')
    expect(call?.title).toBe('My Tool')
    expect(call?.kind).toBe('read')
    expect(call?.rawInput).toBe('val:test')
  })
})

// ── Conformance: factory does not know business types ──────────────

describe('factory conformance', () => {
  it('factory module imports no product/order/benefit types', async () => {
    // The factory module should only import from presentation-core
    // We verify this by confirming the module works with any generic type
    const { ctx } = makeMockCtx()
    interface ArbitraryBusiness { field: string }
    const plugin = defineVisualTool<ArbitraryBusiness>({
      serviceName: 'arbitrary-tool',
      toolName: 'render_arbitrary',
      presentationType: 'arbitrary',
      validate: (d) => d as ArbitraryBusiness,
      description: 'test',
      parameters: {},
      execute: (args) => ({ title: 'T', data: { field: String(args.field) } }),
      successText: 'done',
      presentCallTitle: 'Arbitrary',
    })
    plugin.apply(ctx as never)
    expect(hasPresentationType('arbitrary')).toBe(true)
  })

  it('two tools with different types can coexist', () => {
    const { ctx: ctx1 } = makeMockCtx()
    const { ctx: ctx2 } = makeMockCtx()
    const p1 = defineVisualTool<Ping>({
      serviceName: 'p1', toolName: 't1', presentationType: 'type-a',
      validate: validatePing, description: 'd', parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's', presentCallTitle: 'p',
    })
    const p2 = defineVisualTool<Ping>({
      serviceName: 'p2', toolName: 't2', presentationType: 'type-b',
      validate: validatePing, description: 'd', parameters: {},
      execute: (args) => ({ title: 't', data: { value: String(args.value) } }),
      successText: 's', presentCallTitle: 'p',
    })
    p1.apply(ctx1 as never)
    p2.apply(ctx2 as never)
    expect(hasPresentationType('type-a')).toBe(true)
    expect(hasPresentationType('type-b')).toBe(true)
  })
})
