import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type React from 'react'
import type { BtwSideQuestionRuntime } from '../../application/ports/btwSideQuestion.js'
import { call as compatibilityCall } from './btw.js'
import {
  call as presentationCall,
  callWithRuntime,
} from '../../presentation/commands/btw.js'

function createRuntime() {
  let uses = 0
  const runtime: BtwSideQuestionRuntime<any> = {
    recordUse() {
      uses += 1
    },
    async ask() {
      return { response: 'answer' }
    },
  }
  return { runtime, getUses: () => uses }
}

test('preserves usage output without invoking the runtime', async () => {
  const { runtime, getUses } = createRuntime()
  let completed: unknown[] | undefined

  expect(
    await callWithRuntime(
      runtime,
      (...args) => {
        completed = args
      },
      { options: {} },
      '   ',
    ),
  ).toBeNull()
  expect(completed).toEqual([
    'Usage: /btw <your question>',
    { display: 'system' },
  ])
  expect(getUses()).toBe(0)
})

test('records valid use and installs the supplied runtime on the view context', async () => {
  const { runtime, getUses } = createRuntime()
  const node = await callWithRuntime(
    runtime,
    () => {},
    { options: {} },
    '  what changed?  ',
  )

  expect(getUses()).toBe(1)
  expect(node).not.toBeNull()
  expect((node as React.ReactElement<any>).props.question).toBe('what changed?')
  expect(
    (node as React.ReactElement<any>).props.context.options
      .btwSideQuestionRuntime,
  ).toBe(runtime)
})

test('keeps the historical facade and requires composition in Presentation', async () => {
  const { runtime, getUses } = createRuntime()
  const context = { options: { btwSideQuestionRuntime: runtime } }

  expect(compatibilityCall.length).toBe(3)
  expect(presentationCall.length).toBe(3)
  expect(await compatibilityCall(() => {}, context as never, 'question')).not.toBeNull()
  expect(getUses()).toBe(1)
  await expect(
    presentationCall(() => {}, { options: {} }, 'question'),
  ).rejects.toThrow('The /btw runtime is missing from the command context')
})

test('keeps query and configuration side effects out of Presentation', () => {
  const indexSource = readFileSync(new URL('./index.ts', import.meta.url), 'utf8')
  const viewSource = readFileSync(
    new URL('../../presentation/commands/btw.tsx', import.meta.url),
    'utf8',
  )
  const facadeSource = readFileSync(new URL('./btw.tsx', import.meta.url), 'utf8')
  const lazyRuntimeSource = readFileSync(
    new URL('../../bootstrap/lazyBtwSideQuestionRuntime.ts', import.meta.url),
    'utf8',
  )
  const replSource = readFileSync(
    new URL('../../screens/REPL.tsx', import.meta.url),
    'utf8',
  )
  const replLauncherSource = readFileSync(
    new URL('../../replLauncher.tsx', import.meta.url),
    'utf8',
  )
  const dialogLauncherSource = readFileSync(
    new URL('../../dialogLaunchers.tsx', import.meta.url),
    'utf8',
  )

  expect(indexSource).toContain("import('../../presentation/commands/btw.js')")
  expect(indexSource).not.toContain("import('./btw.js')")
  for (const forbidden of [
    '/bootstrap/',
    '/utils/forkedAgent.js',
    '/utils/sideQuestion.js',
    '/utils/config.js',
    '/commands.js',
  ]) {
    expect(viewSource).not.toContain(forbidden)
  }
  expect(facadeSource).toContain('/bootstrap/lazyBtwSideQuestionRuntime.js')
  expect(facadeSource).toContain('/presentation/commands/btw.js')
  const concreteRuntimePath = './' + 'btwSideQuestion.js'
  expect(lazyRuntimeSource).toContain(`require('${concreteRuntimePath}')`)
  expect(lazyRuntimeSource).not.toContain(`from '${concreteRuntimePath}'`)
  expect(replSource).toContain('btwSideQuestionRuntime')
  expect(replLauncherSource).toContain(
    'btwSideQuestionRuntime={lazyBtwSideQuestionRuntime}',
  )
  expect(dialogLauncherSource).toContain(
    'btwSideQuestionRuntime={lazyBtwSideQuestionRuntime}',
  )
})
