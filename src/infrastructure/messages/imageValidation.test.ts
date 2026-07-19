import { describe, expect, test } from 'bun:test'
import { API_IMAGE_MAX_BASE64_SIZE } from '../../constants/apiLimits.js'
import {
  ImageSizeError,
  validateImagesForAPI,
} from './imageValidation.js'

describe('API image validation infrastructure', () => {
  test('accepts non-user messages and images within the API limit', () => {
    expect(() =>
      validateImagesForAPI([
        { type: 'assistant', message: { content: [] } },
        {
          type: 'user',
          message: {
            content: [
              {
                type: 'image',
                source: { type: 'base64', data: 'small' },
              },
            ],
          },
        },
      ]),
    ).not.toThrow()
  })

  test('reports an oversized base64 image with the established error type', () => {
    expect(() =>
      validateImagesForAPI([
        {
          type: 'user',
          message: {
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  data: 'a'.repeat(API_IMAGE_MAX_BASE64_SIZE + 1),
                },
              },
            ],
          },
        },
      ]),
    ).toThrow(ImageSizeError)
  })

  test('preserves the legacy image-validation facade identities', async () => {
    const legacy = await import('../../utils/imageValidation.js')

    expect(legacy.ImageSizeError).toBe(ImageSizeError)
    expect(legacy.validateImagesForAPI).toBe(validateImagesForAPI)
  })
})
