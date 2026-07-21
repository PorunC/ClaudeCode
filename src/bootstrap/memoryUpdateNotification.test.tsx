import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import {
  getRelativeMemoryPath,
  MemoryUpdateNotification as CompatibilityMemoryUpdateNotification,
} from '../components/memory/MemoryUpdateNotification.js'
import { Box, Text } from '../ink.js'
import { getMemoryDisplayPath } from '../infrastructure/memory/memoryPath.js'
import { MemoryUpdateNotification as PresentationMemoryUpdateNotification } from '../presentation/memory/MemoryUpdateNotification.js'
import { getMemoryUpdateDisplayPath } from './memoryUpdateNotification.js'

describe('memory update notification composition', () => {
  test('preserves compatibility identities and layer boundaries', async () => {
    expect(CompatibilityMemoryUpdateNotification.length).toBe(1)
    expect(PresentationMemoryUpdateNotification.length).toBe(1)
    expect(CompatibilityMemoryUpdateNotification).not.toBe(
      PresentationMemoryUpdateNotification,
    )
    expect(getMemoryUpdateDisplayPath).toBe(getMemoryDisplayPath)
    expect(getRelativeMemoryPath).toBe(getMemoryDisplayPath)

    const [facadeSource, presentationSource, bootstrapSource] =
      await Promise.all([
        Bun.file(
          new URL(
            '../components/memory/MemoryUpdateNotification.tsx',
            import.meta.url,
          ),
        ).text(),
        Bun.file(
          new URL(
            '../presentation/memory/MemoryUpdateNotification.tsx',
            import.meta.url,
          ),
        ).text(),
        Bun.file(
          new URL('./memoryUpdateNotification.ts', import.meta.url),
        ).text(),
      ])

    expect(facadeSource).toContain('/bootstrap/memoryUpdateNotification.js')
    expect(facadeSource).toContain(
      '/presentation/memory/MemoryUpdateNotification.js',
    )
    expect(facadeSource).not.toContain('/infrastructure/')
    expect(presentationSource).not.toContain('/bootstrap/')
    expect(presentationSource).not.toContain('/infrastructure/')
    expect(bootstrapSource).toContain('/infrastructure/memory/memoryPath.js')
  })

  test('renders established copy from an injected display path', () => {
    const requestedPaths: string[] = []
    const result = PresentationMemoryUpdateNotification({
      memoryPath: '/workspace/CLAUDE.md',
      getDisplayPath: path => {
        requestedPaths.push(path)
        return './CLAUDE.md'
      },
    })

    expect(requestedPaths).toEqual(['/workspace/CLAUDE.md'])
    expect(isValidElement(result)).toBe(true)
    if (!isValidElement<{ children: unknown }>(result)) {
      throw new Error('expected memory update notification')
    }
    expect(result.type).toBe(Box)

    const text = result.props.children
    expect(isValidElement(text)).toBe(true)
    if (!isValidElement<{ children: unknown }>(text)) {
      throw new Error('expected memory update notification text')
    }
    expect(text.type).toBe(Text)
    expect(text.props.children).toEqual([
      'Memory updated in ',
      './CLAUDE.md',
      ' · /memory to edit',
    ])
  })
})
