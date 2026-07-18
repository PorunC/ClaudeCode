import { describe, expect, test } from 'bun:test'
import { createPastedPlanFeedbackImage } from './pastedPlanFeedbackImage.js'

describe('pasted plan-feedback image domain rules', () => {
  test('applies the established media type and filename defaults', () => {
    expect(
      createPastedPlanFeedbackImage({
        id: 3,
        content: 'base64',
        mediaType: '',
        filename: '',
      }),
    ).toEqual({
      id: 3,
      type: 'image',
      content: 'base64',
      mediaType: 'image/png',
      filename: 'Pasted image',
      dimensions: undefined,
    })
  })

  test('preserves explicit metadata and dimension identity', () => {
    const dimensions = { originalWidth: 100, displayWidth: 50 }
    const image = createPastedPlanFeedbackImage({
      id: 4,
      content: 'base64',
      mediaType: 'image/webp',
      filename: 'diagram.webp',
      dimensions,
    })

    expect(image).toMatchObject({
      id: 4,
      mediaType: 'image/webp',
      filename: 'diagram.webp',
    })
    expect(image.dimensions).toBe(dimensions)
  })
})
