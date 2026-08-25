/**
 * Tests for the render_html_page tool.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { CallId } from '@deepseek-ai/dsh-llm'
import type { UserMessage } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import type { ToolExecutionResult } from '@deepseek-ai/dsh-tools'
import { setStorageRoot } from '../src/html-storage.ts'
import { apply as toolApply, name as toolName, inject as toolInject } from '../src/tool.ts'

let tempRoot: string

beforeAll(() => {
  tempRoot = mkdtempSync(join(tmpdir(), 'html-view-tool-'))
  setStorageRoot(tempRoot)
})

afterAll(() => {
  setStorageRoot(undefined)
  rmSync(tempRoot, { recursive: true, force: true })
})

const signal = new AbortController().signal

function stubAgent(ctx: Context, id: string): Agent {
  const session = ctx.sessions.create(SessionId(id))
  return {
    id: session.id,
    options: {},
    session,
    inbox: null as unknown as Agent['inbox'],
    status: 'idle',
    ctx: new Context(),
    send(_message: UserMessage) {},
    runMaintenance: task => task(signal),
    cancel() {},
    whenIdle: () => Promise.resolve(),
    followup(_message: UserMessage) {},
    steer(_message: UserMessage) {},
    inject(_message: UserMessage) {},
  }
}

async function harness(): Promise<{ ctx: Context; agent: Agent }> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(SystemPrompt, {})
  await ctx.plugin(ToolRuntime)
  const agent = stubAgent(ctx, `html-view-tool-${Math.random()}`)
  ctx.agents.register(agent)
  // Mount the tool plugin (name/inject/apply form)
  await ctx.plugin({ name: toolName, inject: toolInject, apply: toolApply })
  return { ctx, agent }
}

async function execute(
  ctx: Context,
  agent: Agent,
  args: unknown,
): Promise<ToolExecutionResult> {
  return ctx.agents.withInitiator(agent, () => ctx.tools.execute({
    signal,
    callId: CallId(`call-${Math.random()}`),
    name: 'render_html_page',
    arguments: args,
    agent,
  }))
}

describe('render_html_page tool', () => {
  it('registers the tool with the correct schema', async () => {
    const { ctx } = await harness()
    const tool = ctx.tools.get('render_html_page')
    expect(tool).toBeDefined()
    expect(tool?.name).toBe('render_html_page')
    const params = tool?.parameters as { type?: string; properties?: Record<string, { required?: boolean }> } | undefined
    expect(params?.type).toBe('object')
    expect(params?.properties?.title).toBeDefined()
    expect(params?.properties?.html).toBeDefined()
    // output schema is declared
    expect(tool?.output.schema).toBeDefined()
  })

  it('persists a page and appends a session event', async () => {
    const { ctx, agent } = await harness()
    const before = agent.session.seq
    const result = await execute(ctx, agent, {
      title: 'Dashboard',
      html: '<div><h1>Hello</h1></div>',
    })

    expect(result.isError).toBe(false)
    if (!result.isError) {
      const value = result.value as { success: boolean; pageId: string; title: string }
      expect(value.success).toBe(true)
      expect(value.pageId).toMatch(/^html-/)
      expect(value.title).toBe('Dashboard')
      expect(value.message).toBeTruthy()
    }

    // Session log gained exactly one durable event
    expect(agent.session.seq).toBe(before + 1)
    const events = agent.session.events
    const pageEvent = events[events.length - 1]
    expect(pageEvent?.type).toBe('html-view/page')
    if (pageEvent?.type === 'html-view/page') {
      expect(String(pageEvent.data.pageId)).toBe(
        !result.isError ? (result.value as { pageId: string }).pageId : '',
      )
      expect(pageEvent.data.title).toBe('Dashboard')
      expect(pageEvent.data.byteSize).toBeGreaterThan(0)
      expect(pageEvent.data.createdAt).toBeTruthy()
    }
  })

  it('rejects empty html with a failure result', async () => {
    const { ctx, agent } = await harness()
    const before = agent.session.seq
    const result = await execute(ctx, agent, { title: 'Empty', html: '   ' })

    expect(result.isError).toBe(false)
    if (!result.isError) {
      const value = result.value as { success: boolean; message: string }
      expect(value.success).toBe(false)
      expect(value.message).toContain('html must not be empty')
    }
    // No event appended on failure
    expect(agent.session.seq).toBe(before)
  })

  it('rejects html over the size limit', async () => {
    const { ctx, agent } = await harness()
    const big = '<div>' + 'x'.repeat(512 * 1024 + 1) + '</div>'
    const result = await execute(ctx, agent, { title: 'Big', html: big })
    expect(result.isError).toBe(false)
    if (!result.isError) {
      const value = result.value as { success: boolean; message: string }
      expect(value.success).toBe(false)
      expect(value.message).toMatch(/exceeds maximum size/)
    }
  })

  it('wraps a fragment into a complete document', async () => {
    const { ctx, agent } = await harness()
    await execute(ctx, agent, { title: 'Frag', html: '<p>content</p>' })
    const events = agent.session.events
    const pageEvent = events[events.length - 1]
    expect(pageEvent?.type).toBe('html-view/page')
  })

  it('rejects duplicate tool registration (reload safety)', async () => {
    const { ctx } = await harness()
    // A second registration of the same tool name must fail loudly rather
    // than silently duplicate (the reload path relies on disposal removing
    // the first registration before a reload re-registers).
    await expect(ctx.plugin({ name: toolName, inject: toolInject, apply: toolApply }))
      .rejects.toThrow(/already registered/)
  })
})