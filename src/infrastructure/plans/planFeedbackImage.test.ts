import { describe, expect, test } from 'bun:test'
import type { ImageBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'
import {
  preparePlanFeedbackImage,
  type PlanFeedbackImageDependencies,
} from './planFeedbackImage.js'

describe('plan feedback image infrastructure', () => {
  test('builds a base64 PNG by default and returns the resized block', async () => {
    let received: ImageBlockParam | undefined
    const resized = {
      type: 'image',
      source: {
        type: 'base64',
        media_type: 'image/jpeg',
        data: 'resized',
      },
    } as ImageBlockParam
    const dependencies: PlanFeedbackImageDependencies = {
      resizeImage: async block => {
        received = block
        return { block: resized }
      },
    }

    await expect(
      preparePlanFeedbackImage({ content: 'original' }, dependencies),
    ).resolves.toBe(resized)
    expect(received).toEqual({
      type: 'image',
      source: {
        type: 'base64',
        media_type: 'image/png',
        data: 'original',
      },
    })
  })

  test('forwards an explicit media type to the resizer', async () => {
    let received: ImageBlockParam | undefined
    const dependencies: PlanFeedbackImageDependencies = {
      resizeImage: async block => {
        received = block
        return { block }
      },
    }

    await preparePlanFeedbackImage(
      { content: 'original', mediaType: 'image/webp' },
      dependencies,
    )
    expect(received?.source).toMatchObject({ media_type: 'image/webp' })
  })
})
