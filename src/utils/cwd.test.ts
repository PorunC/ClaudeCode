import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, realpath, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { getCwdState, setCwdState } from '../bootstrap/state.js'
import { getCwd, setCwd } from './cwd.js'

test('working directory state resolves physical and relative paths', async () => {
  const previous = getCwdState()
  const root = await mkdtemp(join(tmpdir(), 'claude-cwd-'))
  const child = join(root, 'child')
  await mkdir(child)

  try {
    setCwd(child)
    expect(getCwd()).toBe(await realpath(child))

    setCwd('child', root)
    expect(getCwd()).toBe(await realpath(child))
    expect(() => setCwd(join(root, 'missing'))).toThrow(
      `Path "${join(root, 'missing')}" does not exist`,
    )

    const legacy = await import('./Shell.js')
    expect(legacy.setCwd).toBe(setCwd)
  } finally {
    setCwdState(previous)
    await rm(root, { recursive: true, force: true })
  }
})
