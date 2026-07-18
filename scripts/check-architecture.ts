import { readFileSync } from 'fs'
import { dirname, join, normalize } from 'path'

type ImportKind = 'import-statement' | 'require-call' | 'dynamic-import'

type Baseline = {
  sourceFiles: number
  staticEdges: number
  allEdges: number
  staticCycleComponents: number
  staticLargestCycle: number
  allCycleComponents: number
  allLargestCycle: number
}

type GraphStats = {
  sourceFiles: number
  staticEdges: number
  allEdges: number
  staticCycleComponents: number
  staticLargestCycle: number
  allCycleComponents: number
  allLargestCycle: number
  unresolvedLocalImports: number
}

const ROOT = process.cwd()
const BASELINE_PATH = join(ROOT, 'scripts', 'architecture-baseline.json')
const SOURCE_GLOB = 'src/**/*.{ts,tsx,js,jsx}'
const APP_STATE_FACADE = 'src/state/AppState.tsx'
const APP_STATE_STORE_FACADE = 'src/state/AppStateStore.ts'
const APP_STATE_FACADE_EXPORT_OWNERS = new Map([
  ['AppStoreContext', 'appStateHooks.ts'],
  ['useAppState', 'appStateHooks.ts'],
  ['useAppStateMaybeOutsideOfProvider', 'appStateHooks.ts'],
  ['useAppStateStore', 'appStateHooks.ts'],
  ['useSetAppState', 'appStateHooks.ts'],
  ['AppState', 'AppStateStore.ts'],
  ['AppStateStore', 'AppStateStore.ts'],
  ['CompletionBoundary', 'application/promptSuggestion/state.ts'],
  ['getDefaultAppState', 'AppStateStore.ts'],
  ['IDLE_SPECULATION_STATE', 'application/promptSuggestion/state.ts'],
  ['SpeculationResult', 'application/promptSuggestion/state.ts'],
  ['SpeculationState', 'application/promptSuggestion/state.ts'],
])
const APP_STATE_STORE_FACADE_EXPORT_OWNERS = new Map([
  ['CompletionBoundary', 'application/promptSuggestion/state.ts'],
  ['IDLE_SPECULATION_STATE', 'application/promptSuggestion/state.ts'],
  ['SpeculationResult', 'application/promptSuggestion/state.ts'],
  ['SpeculationState', 'application/promptSuggestion/state.ts'],
])
const LAYER_NAMES = new Set([
  'bootstrap',
  'presentation',
  'application',
  'domain',
  'infrastructure',
  'shared',
  'compatibility',
])

// These rules only apply to modules that have already moved under a target
// layer. Legacy modules remain outside the map until their callers migrate.
const ALLOWED_LAYER_IMPORTS: Record<string, ReadonlySet<string>> = {
  shared: new Set(['shared']),
  domain: new Set(['domain', 'shared']),
  application: new Set(['application', 'domain', 'shared']),
  infrastructure: new Set([
    'infrastructure',
    'application',
    'domain',
    'shared',
  ]),
  presentation: new Set(['presentation', 'application', 'domain', 'shared']),
  bootstrap: new Set([
    'bootstrap',
    'presentation',
    'application',
    'domain',
    'infrastructure',
    'shared',
    'compatibility',
  ]),
  compatibility: new Set([
    'bootstrap',
    'presentation',
    'application',
    'domain',
    'infrastructure',
    'shared',
    'compatibility',
  ]),
}

function loaderFor(path: string): 'ts' | 'tsx' | 'js' | 'jsx' {
  if (path.endsWith('.tsx')) return 'tsx'
  if (path.endsWith('.jsx')) return 'jsx'
  if (path.endsWith('.js')) return 'js'
  return 'ts'
}

function moduleCandidates(path: string): string[] {
  let base = normalize(path)
  if (base.endsWith('.jsx')) base = base.slice(0, -4)
  if (base.endsWith('.js')) base = base.slice(0, -3)
  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.mjs`,
    `${base}.cjs`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
    join(base, 'index.js'),
  ]
}

function resolveLocalImport(
  importer: string,
  specifier: string,
  sourceFiles: ReadonlySet<string>,
): string | null {
  const base = specifier.startsWith('src/')
    ? specifier
    : specifier.startsWith('.')
      ? join(dirname(importer), specifier)
      : null
  if (!base) return null
  return (
    moduleCandidates(base).find(candidate => sourceFiles.has(candidate)) ?? null
  )
}

function layerFor(path: string): string | null {
  const first = path.split('/')[1]
  return first && LAYER_NAMES.has(first) ? first : null
}

function findNamedImports(
  source: string,
): Array<{ names: string[]; specifier: string }> {
  const imports: Array<{ names: string[]; specifier: string }> = []
  const pattern =
    /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+(['"])([^'"]+)\2/g

  for (const match of source.matchAll(pattern)) {
    imports.push({
      names: match[1]!
        .split(',')
        .map(name =>
          name
            .trim()
            .replace(/^type\s+/, '')
            .split(/\s+as\s+/)[0]!
            .trim(),
        )
        .filter(Boolean),
      specifier: match[3]!,
    })
  }

  return imports
}

function stronglyConnectedComponents(
  graph: ReadonlyMap<string, ReadonlySet<string>>,
): string[][] {
  let index = 0
  const stack: string[] = []
  const onStack = new Set<string>()
  const indices = new Map<string, number>()
  const lowLinks = new Map<string, number>()
  const components: string[][] = []

  const visit = (node: string): void => {
    indices.set(node, index)
    lowLinks.set(node, index)
    index += 1
    stack.push(node)
    onStack.add(node)

    for (const dependency of graph.get(node) ?? []) {
      if (!indices.has(dependency)) {
        visit(dependency)
        lowLinks.set(
          node,
          Math.min(lowLinks.get(node)!, lowLinks.get(dependency)!),
        )
      } else if (onStack.has(dependency)) {
        lowLinks.set(
          node,
          Math.min(lowLinks.get(node)!, indices.get(dependency)!),
        )
      }
    }

    if (lowLinks.get(node) !== indices.get(node)) return

    const component: string[] = []
    let current: string
    do {
      current = stack.pop()!
      onStack.delete(current)
      component.push(current)
    } while (current !== node)
    if (component.length > 1) components.push(component)
  }

  for (const file of graph.keys()) {
    if (!indices.has(file)) visit(file)
  }

  return components
}

async function buildGraph(): Promise<{
  stats: GraphStats
  layerViolations: string[]
  legacyAppStateFacadeImports: string[]
}> {
  const sourceFiles = [
    ...new Bun.Glob(SOURCE_GLOB).scanSync({ cwd: ROOT, absolute: false }),
  ].sort()
  const sourceSet = new Set(sourceFiles)
  const allGraph = new Map<string, Set<string>>(
    sourceFiles.map(file => [file, new Set<string>()]),
  )
  const staticGraph = new Map<string, Set<string>>(
    sourceFiles.map(file => [file, new Set<string>()]),
  )
  const layerViolations: string[] = []
  const legacyAppStateFacadeImports: string[] = []
  let unresolvedLocalImports = 0

  for (const importer of sourceFiles) {
    const source = await Bun.file(join(ROOT, importer)).text()
    for (const imported of findNamedImports(source)) {
      const target = resolveLocalImport(importer, imported.specifier, sourceSet)
      const exportOwners =
        target === APP_STATE_FACADE
          ? APP_STATE_FACADE_EXPORT_OWNERS
          : target === APP_STATE_STORE_FACADE
            ? APP_STATE_STORE_FACADE_EXPORT_OWNERS
            : null
      const dedicatedImports = exportOwners
        ? imported.names.flatMap(name => {
            const owner = exportOwners.get(name)
            return owner ? [`${name} -> ${owner}`] : []
          })
        : []
      if (target && exportOwners && dedicatedImports.length > 0) {
        legacyAppStateFacadeImports.push(
          `${importer} imports ${dedicatedImports.join(', ')} from ${target}`,
        )
      }
    }
    const imports = new Bun.Transpiler({ loader: loaderFor(importer) }).scanImports(
      source,
    ) as Array<{ kind: ImportKind; path: string }>

    for (const imported of imports) {
      const target = resolveLocalImport(importer, imported.path, sourceSet)
      if (!target) {
        if (imported.path.startsWith('.') || imported.path.startsWith('src/')) {
          unresolvedLocalImports += 1
        }
        continue
      }

      allGraph.get(importer)!.add(target)
      if (imported.kind === 'import-statement') {
        staticGraph.get(importer)!.add(target)
      }

      const importerLayer = layerFor(importer)
      const targetLayer = layerFor(target)
      if (
        importerLayer &&
        targetLayer &&
        !ALLOWED_LAYER_IMPORTS[importerLayer]!.has(targetLayer)
      ) {
        layerViolations.push(
          `${importer} -> ${target} (${importerLayer} -> ${targetLayer})`,
        )
      }
    }
  }

  const staticCycles = stronglyConnectedComponents(staticGraph)
  const allCycles = stronglyConnectedComponents(allGraph)
  const edgeCount = (graph: ReadonlyMap<string, ReadonlySet<string>>): number =>
    [...graph.values()].reduce((total, dependencies) => total + dependencies.size, 0)

  return {
    stats: {
      sourceFiles: sourceFiles.length,
      staticEdges: edgeCount(staticGraph),
      allEdges: edgeCount(allGraph),
      staticCycleComponents: staticCycles.length,
      staticLargestCycle: Math.max(0, ...staticCycles.map(c => c.length)),
      allCycleComponents: allCycles.length,
      allLargestCycle: Math.max(0, ...allCycles.map(c => c.length)),
      unresolvedLocalImports,
    },
    layerViolations,
    legacyAppStateFacadeImports,
  }
}

function loadBaseline(): Baseline {
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Baseline
}

function reportAndValidate(stats: GraphStats, baseline: Baseline): void {
  console.log(`architecture source files: ${stats.sourceFiles}`)
  console.log(`architecture static edges: ${stats.staticEdges}`)
  console.log(`architecture all local edges: ${stats.allEdges}`)
  console.log(
    `architecture cycles: static=${stats.staticCycleComponents} (max ${stats.staticLargestCycle}), all=${stats.allCycleComponents} (max ${stats.allLargestCycle})`,
  )
  console.log(`unresolved local imports: ${stats.unresolvedLocalImports}`)

  const regressions: string[] = []
  const metrics: Array<[keyof Baseline, string]> = [
    ['staticCycleComponents', 'static cycle components'],
    ['staticLargestCycle', 'largest static cycle'],
    ['allCycleComponents', 'all cycle components'],
    ['allLargestCycle', 'largest all-import cycle'],
  ]
  for (const [key, label] of metrics) {
    if (stats[key] > baseline[key]) {
      regressions.push(`${label}: ${baseline[key]} -> ${stats[key]}`)
    }
  }

  if (regressions.length > 0) {
    throw new Error(`architecture baseline regressions:\n- ${regressions.join('\n- ')}`)
  }
}

const { stats, layerViolations, legacyAppStateFacadeImports } = await buildGraph()
const baseline = loadBaseline()
reportAndValidate(stats, baseline)

if (layerViolations.length > 0) {
  throw new Error(
    `layer dependency violations:\n- ${layerViolations.join('\n- ')}`,
  )
}

if (legacyAppStateFacadeImports.length > 0) {
  throw new Error(
    `AppState compatibility imports must use their owning modules:\n- ${legacyAppStateFacadeImports.join('\n- ')}`,
  )
}

console.log('architecture dependency check: passed')
