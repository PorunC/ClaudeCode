import { describe, expect, test } from 'bun:test'
import {
  addPlanFeedbackImage,
  type AddPlanFeedbackImageDependencies,
} from './addPlanFeedbackImage.js'

describe('add plan-feedback image application flow', () => {
  test('caches and starts storage before publishing the same image', () => {
    const events: string[] = []
    const seen: unknown[] = []
    const dependencies: AddPlanFeedbackImageDependencies = {
      cacheImagePath: image => {
        events.push('cache')
        seen.push(image)
        return '/tmp/image.png'
      },
      storeImage: image => {
        events.push('store')
        seen.push(image)
        return new Promise(() => {})
      },
    }

    const result = addPlanFeedbackImage(dependencies, {
      id: 1,
      content: 'base64',
      publishImage: image => {
        events.push('publish')
        seen.push(image)
      },
    })

    expect(events).toEqual(['cache', 'store', 'publish'])
    expect(seen).toEqual([result, result, result])
  })

  test('does not store or publish when synchronous caching fails', () => {
    const events: string[] = []
    const failure = new Error('cache failed')

    expect(() =>
      addPlanFeedbackImage(
        {
          cacheImagePath: () => {
            events.push('cache')
            throw failure
          },
          storeImage: async () => {
            events.push('store')
            return null
          },
        },
        {
          id: 1,
          content: 'base64',
          publishImage: () => events.push('publish'),
        },
      ),
    ).toThrow(failure)
    expect(events).toEqual(['cache'])
  })
})
