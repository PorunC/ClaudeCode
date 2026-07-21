import { describe, expect, test } from 'bun:test'
import {
  classifyLocalImport,
  findTypeOnlyImportSpecifiers,
  getCycleMetricRegressions,
  getDeclaredLayerDependencyViolations,
  getLayerDependencyViolation,
  getLayerPurityViolations,
  getUnexpectedUnresolvedImports,
  isIdeFacadeImportAllowed,
  isMcpConfigFacadeImportAllowed,
} from './check-architecture.js'

describe('layer dependency policy', () => {
  test('extracts named, default, namespace, and re-exported type dependencies', () => {
    expect(
      findTypeOnlyImportSpecifiers(`
        import type { ApplicationPort } from '../application/port.js'
        import type DomainModel from '../domain/model.js'
        import type * as SharedTypes from '../shared/types.js'
        export type { PresentationModel } from '../presentation/model.js'
      `),
    ).toEqual([
      '../application/port.js',
      '../domain/model.js',
      '../presentation/model.js',
      '../shared/types.js',
    ])
  })

  test('rejects reverse dependencies and allows inward dependencies', () => {
    expect(
      getLayerDependencyViolation(
        'src/application/useCase.ts',
        'src/presentation/view.tsx',
      ),
    ).toBe(
      'src/application/useCase.ts -> src/presentation/view.tsx (application -> presentation)',
    )
    expect(
      getLayerDependencyViolation(
        'src/infrastructure/adapter.ts',
        'src/presentation/view.tsx',
      ),
    ).toBe(
      'src/infrastructure/adapter.ts -> src/presentation/view.tsx (infrastructure -> presentation)',
    )
    expect(
      getLayerDependencyViolation(
        'src/presentation/view.tsx',
        'src/application/useCase.ts',
      ),
    ).toBeNull()
  })

  test('connects type declaration scanning to layer enforcement', () => {
    const sourceFiles = new Set([
      'src/application/useCase.ts',
      'src/presentation/view.tsx',
    ])

    expect(
      getDeclaredLayerDependencyViolations(
        'src/application/useCase.ts',
        "import type { ViewModel } from '../presentation/view.js'",
        sourceFiles,
      ),
    ).toEqual([
      'src/application/useCase.ts -> src/presentation/view.tsx (application -> presentation)',
    ])
  })
})

describe('local import classification', () => {
  const sourceFiles = new Set([
    'src/domain/rules.ts',
    'src/presentation/view.tsx',
  ])
  const repositoryFiles = new Set([
    'package.json',
    'src/presentation/prompt.md',
  ])
  const isFile = (path: string): boolean => repositoryFiles.has(path)

  test('resolves source modules before non-source repository files', () => {
    expect(
      classifyLocalImport(
        'src/presentation/view.tsx',
        '../domain/rules.js',
        sourceFiles,
        isFile,
      ),
    ).toEqual({ kind: 'source', target: 'src/domain/rules.ts' })
  })

  test('separates repository assets from missing local modules', () => {
    expect(
      classifyLocalImport(
        'src/presentation/view.tsx',
        './prompt.md',
        sourceFiles,
        isFile,
      ),
    ).toEqual({
      kind: 'non-source',
      target: 'src/presentation/prompt.md',
    })
    expect(
      classifyLocalImport(
        'src/presentation/view.tsx',
        '../../package.json',
        sourceFiles,
        isFile,
      ),
    ).toEqual({ kind: 'non-source', target: 'package.json' })
    expect(
      classifyLocalImport(
        'src/presentation/view.tsx',
        './missing.js',
        sourceFiles,
        isFile,
      ),
    ).toEqual({ kind: 'unresolved' })
  })

  test('keeps package imports outside the local dependency graph', () => {
    expect(
      classifyLocalImport(
        'src/presentation/view.tsx',
        'react',
        sourceFiles,
        isFile,
      ),
    ).toEqual({ kind: 'external' })
  })
})

describe('MCP compatibility facade import policy', () => {
  test('rejects production modules regardless of source extension', () => {
    expect(isMcpConfigFacadeImportAllowed('src/main.tsx')).toBeFalse()
    expect(
      isMcpConfigFacadeImportAllowed('src/services/mcp/client.ts'),
    ).toBeFalse()
    expect(isMcpConfigFacadeImportAllowed('src/legacy.js')).toBeFalse()
    expect(isMcpConfigFacadeImportAllowed('src/legacy.jsx')).toBeFalse()
  })

  test('allows compatibility assertions in TypeScript test modules', () => {
    expect(
      isMcpConfigFacadeImportAllowed(
        'src/bootstrap/mcpConfigScopes.test.ts',
      ),
    ).toBeTrue()
    expect(
      isMcpConfigFacadeImportAllowed(
        'src/bootstrap/mcpConfigScopes.test.tsx',
      ),
    ).toBeTrue()
  })
})

describe('IDE compatibility facade import policy', () => {
  test('rejects production modules regardless of source extension', () => {
    expect(isIdeFacadeImportAllowed('src/main.tsx')).toBeFalse()
    expect(isIdeFacadeImportAllowed('src/components/Dialog.tsx')).toBeFalse()
    expect(isIdeFacadeImportAllowed('src/legacy.js')).toBeFalse()
    expect(isIdeFacadeImportAllowed('src/legacy.jsx')).toBeFalse()
  })

  test('allows compatibility assertions in TypeScript test modules', () => {
    expect(
      isIdeFacadeImportAllowed('src/bootstrap/ideIdentity.test.ts'),
    ).toBeTrue()
    expect(
      isIdeFacadeImportAllowed('src/bootstrap/ideIdentity.test.tsx'),
    ).toBeTrue()
  })
})

describe('architecture cycle regression policy', () => {
  const baseline = {
    staticCyclicNodes: 120,
    staticLargestCycle: 120,
    allCyclicNodes: 342,
    allLargestCycle: 342,
  }

  test('allows a large component to split when cyclic coverage shrinks', () => {
    expect(
      getCycleMetricRegressions(
        {
          staticCyclicNodes: 87,
          staticLargestCycle: 87,
          allCyclicNodes: 293,
          allLargestCycle: 291,
        },
        baseline,
      ),
    ).toEqual([])
  })

  test('rejects expanded cyclic coverage and a larger component', () => {
    expect(
      getCycleMetricRegressions(
        {
          staticCyclicNodes: 121,
          staticLargestCycle: 120,
          allCyclicNodes: 342,
          allLargestCycle: 343,
        },
        baseline,
      ),
    ).toEqual([
      'static cyclic nodes: 120 -> 121',
      'largest all-import cycle: 342 -> 343',
    ])
  })
})

describe('known restoration import gaps', () => {
  test('allows registered gaps and gaps that have been restored', () => {
    expect(
      getUnexpectedUnresolvedImports(
        ['src/a.ts -> ./missing.js'],
        ['src/a.ts -> ./missing.js', 'src/b.ts -> ./restored.js'],
      ),
    ).toEqual([])
  })

  test('reports each unregistered gap once in stable order', () => {
    expect(
      getUnexpectedUnresolvedImports(
        [
          'src/z.ts -> ./missing.js',
          'src/a.ts -> ./missing.js',
          'src/z.ts -> ./missing.js',
        ],
        [],
      ),
    ).toEqual([
      'src/a.ts -> ./missing.js',
      'src/z.ts -> ./missing.js',
    ])
  })
})

describe('layer purity policy', () => {
  test('rejects runtime globals and side-effect imports in Application', () => {
    expect(
      getLayerPurityViolations(
        'src/application/useCase.ts',
        'export const value = process.env.USER_TYPE',
        [],
      ),
    ).toEqual([
      'src/application/useCase.ts uses a process, runtime, or network global',
    ])
    expect(
      getLayerPurityViolations(
        'src/application/useCase.ts',
        '',
        [{ path: 'fs/promises' }],
      ),
    ).toEqual([
      'src/application/useCase.ts imports forbidden runtime module fs/promises',
    ])
  })

  test('rejects concrete SDK imports in every side-effect-free layer', () => {
    expect(
      getLayerPurityViolations(
        'src/domain/rules.ts',
        '',
        [{ path: '@anthropic-ai/sdk/resources/messages.mjs' }],
      ),
    ).toEqual([
      'src/domain/rules.ts imports concrete SDK @anthropic-ai/sdk/resources/messages.mjs',
    ])
    expect(
      getLayerPurityViolations(
        'src/application/ports/client.ts',
        '',
        [{ path: '@modelcontextprotocol/sdk/types.js' }],
      ),
    ).toEqual([
      'src/application/ports/client.ts imports concrete SDK @modelcontextprotocol/sdk/types.js',
    ])
    expect(
      getLayerPurityViolations(
        'src/presentation/view.tsx',
        '',
        [{ path: '@anthropic-ai/sdk/resources/messages.mjs' }],
      ),
    ).toEqual([
      'src/presentation/view.tsx imports concrete SDK @anthropic-ai/sdk/resources/messages.mjs',
    ])
  })

  test('does not inspect legacy or Infrastructure modules', () => {
    expect(
      getLayerPurityViolations(
        'src/infrastructure/fsAdapter.ts',
        'process.env.USER_TYPE',
        [{ path: 'fs' }],
      ),
    ).toEqual([])
    expect(
      getLayerPurityViolations(
        'src/application/useCase.test.ts',
        'process.env.USER_TYPE',
        [{ path: 'fs' }],
      ),
    ).toEqual([])
  })
})
