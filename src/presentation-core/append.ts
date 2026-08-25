/**
 * Presentation Core — appendVisualBlock helper.
 *
 * Extracts the stable boilerplate shared by all Presentation Tools:
 * blockId generation + visual-view/block event append.
 *
 * The tool remains responsible for:
 * - building the typed business result
 * - calling its own specific validator
 * - checking agent presence
 * - constructing the tool result object
 */

import { generateBlockId } from '../visual-block/types.ts'
import type { VisualBlockId } from '../visual-block/types.ts'
import type { VisualBlockEventData } from '../types.ts'

/** Minimal duck type for the session dependency. */
type SessionSink = {
  append(type: 'visual-view/block', data: VisualBlockEventData): void
}

/**
 * Generate a blockId, construct the visual-view/block payload,
 * and append it to the session. Returns the generated blockId.
 */
export function appendVisualBlock(
  session: SessionSink,
  type: string,
  title: string,
  data: unknown,
): VisualBlockId {
  const blockId = generateBlockId()
  session.append('visual-view/block', {
    blockId,
    type,
    title,
    data,
    createdAt: new Date().toISOString(),
  })
  return blockId
}
