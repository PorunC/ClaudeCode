import { describe, expect, test } from 'bun:test'
import { allocateImagePasteIds } from './imagePasteIds.js'

describe('image paste ID domain policy', () => {
  test('returns no IDs when there are no image blocks', () => {
    const messages = [
      { type: 'user', imagePasteIds: [8] },
    ] as never[]

    expect(allocateImagePasteIds(messages, undefined)).toBeUndefined()
    expect(allocateImagePasteIds(messages, [])).toBeUndefined()
    expect(
      allocateImagePasteIds(messages, [{ type: 'text' }, { type: 'tool_result' }]),
    ).toBeUndefined()
  })

  test('starts after the largest existing user image ID', () => {
    const messages = [
      { type: 'assistant', imagePasteIds: [100] },
      { type: 'user', imagePasteIds: [2, 7] },
      { type: 'user', imagePasteIds: [4, 11] },
    ] as never[]

    expect(
      allocateImagePasteIds(messages, [
        { type: 'image' },
        { type: 'text' },
        { type: 'image' },
      ]),
    ).toEqual([12, 13])
  })

  test('does not mutate messages or content blocks while allocating', () => {
    const messages = [{ type: 'user', imagePasteIds: [3] }] as never[]
    const contentBlocks = [{ type: 'image' }, { type: 'image' }]

    expect(allocateImagePasteIds(messages, contentBlocks)).toEqual([4, 5])
    expect(messages).toEqual([{ type: 'user', imagePasteIds: [3] }])
    expect(contentBlocks).toEqual([{ type: 'image' }, { type: 'image' }])
  })
})
