/**
 * Tests for the client-side ConversationNodeDefinition.
 */
import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { ConversationNodeContext, ConversationMatch, ConversationNodeDefinition } from '@deepseek-ai/dsh-client-runtime/client'
import { htmlPageDefinition, pageUrl } from '../src/client.ts'
import type {} from '../src/types.js'

async function makePageEvent(): Promise<SessionEvent<'html-view/page'>> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  const session = ctx.sessions.create(SessionId(`test-${Math.random()}`))
  const event = session.append('html-view/page', {
    pageId: 'html-11111111-2222-3333-4444-555555555555',
    title: 'Dashboard',
    createdAt: '2026-01-01T00:00:00.000Z',
    byteSize: 1234,
  })
  return event as SessionEvent<'html-view/page'>
}

function matchResult(event: SessionEvent): { id: string; role: 'start' | 'update' } {
  const result = htmlPageDefinition.match(event)
  expect(result).not.toBeNull()
  return result as { id: string; role: 'start' | 'update' }
}

function matchFor(event: SessionEvent): ConversationMatch {
  const { role } = matchResult(event)
  return {
    event,
    view: undefined,
    role,
    location: { kind: 'unresolved' },
  }
}

function contextWith(event: SessionEvent<'html-view/page'>, match: ConversationMatch): ConversationNodeContext {
  return {
    key: 'html-page:html-11111111-2222-3333-4444-555555555555',
    kind: 'html-page',
    id: 'html-11111111-2222-3333-4444-555555555555',
    matches: [match],
    start: match,
    state: undefined,
    current: new Map(),
  }
}

describe('htmlPageDefinition', () => {
  it('matches html-view/page with pageId identity and start role', async () => {
    const event = await makePageEvent()
    const match = matchResult(event)
    expect(match.role).toBe('start')
    expect(match.id).toBe('html-11111111-2222-3333-4444-555555555555')
  })

  it('returns null for unrelated events', () => {
    expect(htmlPageDefinition.match({ type: 'turn/start', seq: 0, time: 0, data: { turn: 1 } } as SessionEvent)).toBeNull()
    expect(htmlPageDefinition.match({ type: 'user/message', seq: 0, time: 0, data: {} } as SessionEvent)).toBeNull()
  })

  it('start builds state from the page event', async () => {
    const event = await makePageEvent()
    const match = matchFor(event)
    const ctx = contextWith(event, match)
    const state = htmlPageDefinition.start(ctx, match)
    expect(state.pageId).toBe('html-11111111-2222-3333-4444-555555555555')
    expect(state.title).toBe('Dashboard')
    expect(state.byteSize).toBe(1234)
    expect(state.createdAt).toBe('2026-01-01T00:00:00.000Z')
  })

  it('buildViewNode produces the chat node with kind html-page', async () => {
    const event = await makePageEvent()
    const match = matchFor(event)
    const ctx = contextWith(event, match)
    const state = htmlPageDefinition.start(ctx, match)
    const withState: ConversationNodeContext = { ...ctx, state }
    const node = htmlPageDefinition.buildViewNode(withState)
    expect(node).not.toBeNull()
    expect(node?.kind).toBe('html-page')
    expect(node?.target).toBe('chat')
    const data = node?.data as { pageId: string; title: string; url: string }
    expect(data.pageId).toBe('html-11111111-2222-3333-4444-555555555555')
    expect(data.title).toBe('Dashboard')
    expect(data.url).toBe(pageUrl('html-11111111-2222-3333-4444-555555555555'))
    expect(data.url).toBe('/html-pages/html-11111111-2222-3333-4444-555555555555.html')
  })

  it('returns null from buildViewNode when state is absent', () => {
    const event = { type: 'turn/start', seq: 0, time: 0, data: { turn: 1 } } as SessionEvent
    const ctx = {
      key: 'k', kind: 'html-page', id: 'id', matches: [], start: undefined,
      state: undefined, current: new Map(),
    } as ConversationNodeContext
    expect(htmlPageDefinition.buildViewNode({ ...ctx, state: undefined })).toBeNull()
    void event
  })

  it('multiple pageIds produce distinct business identities', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    const session = ctx.sessions.create(SessionId(`multi-${Math.random()}`))
    const e1 = session.append('html-view/page', {
      pageId: 'html-a1111111-2222-3333-4444-555555555555',
      title: 'A', createdAt: '2026-01-01T00:00:00.000Z', byteSize: 1,
    })
    const e2 = session.append('html-view/page', {
      pageId: 'html-b2222222-2222-3333-4444-555555555555',
      title: 'B', createdAt: '2026-01-01T00:00:00.000Z', byteSize: 1,
    })
    const m1 = matchResult(e1)
    const m2 = matchResult(e2)
    expect(m1.id).not.toBe(m2.id)
    expect(m1.id).toBe('html-a1111111-2222-3333-4444-555555555555')
    expect(m2.id).toBe('html-b2222222-2222-3333-4444-555555555555')
  })
})