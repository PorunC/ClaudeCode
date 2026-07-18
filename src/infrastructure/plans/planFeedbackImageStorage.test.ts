import { expect, test } from 'bun:test'
import { createPastedPlanFeedbackImage } from '../../domain/plans/pastedPlanFeedbackImage.js'
import {
  cachePlanFeedbackImagePath,
  storePlanFeedbackImage,
  type PlanFeedbackImageStorageDependencies,
} from './planFeedbackImageStorage.js'

test('plan feedback storage forwards the same image to legacy adapters', async () => {
  const image = createPastedPlanFeedbackImage({ id: 1, content: 'base64' })
  const seen: unknown[] = []
  const dependencies = {
    cachePath: content => {
      seen.push(content)
      return '/tmp/image.png'
    },
    store: async content => {
      seen.push(content)
      return '/tmp/image.png'
    },
  } as PlanFeedbackImageStorageDependencies

  expect(cachePlanFeedbackImagePath(image, dependencies)).toBe(
    '/tmp/image.png',
  )
  await expect(storePlanFeedbackImage(image, dependencies)).resolves.toBe(
    '/tmp/image.png',
  )
  expect(seen).toEqual([image, image])
})
