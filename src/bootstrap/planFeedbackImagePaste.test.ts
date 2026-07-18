import { expect, test } from 'bun:test'
import { createPlanFeedbackImagePaste } from './planFeedbackImagePaste.js'

test('plan feedback image composition forwards runtime storage adapters', () => {
  const events: string[] = []
  const addImage = createPlanFeedbackImagePaste({
    cacheImagePath: () => {
      events.push('cache')
      return '/tmp/image.png'
    },
    storeImage: async () => {
      events.push('store')
      return '/tmp/image.png'
    },
  })

  expect(
    addImage({
      id: 1,
      content: 'base64',
      publishImage: () => events.push('publish'),
    }),
  ).toBeUndefined()
  expect(events).toEqual(['cache', 'store', 'publish'])
})
