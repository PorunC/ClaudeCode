import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  appendPromptDumpEntries,
  appendPromptDumpResponse,
  capturePromptDumpResponse,
  hashPromptDumpString,
} from './promptDumpStorage.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

describe('prompt-dump storage adapters', () => {
  test('preserves SHA-256 hashing', () => {
    expect(hashPromptDumpString('prompt')).toBe(
      'cf07194ee232eb531e15f690000d19846dea69cf05504782658afcfacb9228a2',
    )
  })

  test('creates the request directory and appends newline-delimited entries', async () => {
    const calls: string[] = []
    let finish: (() => void) | undefined
    const completed = new Promise<void>(resolve => {
      finish = resolve
    })

    appendPromptDumpEntries('/tmp/prompts/agent.jsonl', ['one', 'two'], {
      async mkdir(path) {
        calls.push(`mkdir:${path}`)
      },
      async appendFile(path, content) {
        calls.push(`append:${path}:${content}`)
        finish?.()
      },
    })
    await completed

    expect(calls).toEqual([
      'mkdir:/tmp/prompts',
      'append:/tmp/prompts/agent.jsonl:one\ntwo\n',
    ])
  })

  test('skips empty request writes and swallows filesystem failures', async () => {
    const calls: string[] = []
    const dependencies = {
      async mkdir(path: string) {
        calls.push(path)
        throw new Error('mkdir failed')
      },
      async appendFile() {
        calls.push('append')
      },
    }

    appendPromptDumpEntries('/tmp/prompts/agent.jsonl', [], dependencies)
    appendPromptDumpEntries(
      '/tmp/prompts/agent.jsonl',
      ['entry'],
      dependencies,
    )
    await Bun.sleep(0)

    expect(calls).toEqual(['/tmp/prompts'])
  })

  test('captures JSON responses with one trailing newline', async () => {
    const writes: Array<{ path: string; content: string }> = []

    await capturePromptDumpResponse(
      new Response(JSON.stringify({ id: 'message-1' }), {
        headers: { 'content-type': 'application/json' },
      }),
      'response-1',
      '/tmp/prompts/agent.jsonl',
      {
        parseJson: JSON.parse,
        serializeJson: JSON.stringify,
        async appendFile(path, content) {
          writes.push({ path, content })
        },
      },
    )

    expect(writes).toEqual([
      {
        path: '/tmp/prompts/agent.jsonl',
        content:
          '{"type":"response","timestamp":"response-1","data":{"id":"message-1"}}\n',
      },
    ])
  })

  test('captures valid SSE data chunks and always releases the reader', async () => {
    const encoder = new TextEncoder()
    const values = [
      encoder.encode('data: {"index":1}\n\ndata: malformed\n\n'),
      encoder.encode('data: [DONE]\n\ndata:{"ignored":true}\n'),
    ]
    let readIndex = 0
    let released = false
    const response = {
      headers: new Headers({ 'content-type': 'text/event-stream' }),
      body: {
        getReader() {
          return {
            async read() {
              const value = values[readIndex++]
              return value
                ? { done: false, value }
                : { done: true, value: undefined }
            },
            releaseLock() {
              released = true
            },
          }
        },
      },
    } as unknown as Response
    const writes: string[] = []

    await capturePromptDumpResponse(
      response,
      'response-1',
      '/tmp/prompts/agent.jsonl',
      {
        parseJson: JSON.parse,
        serializeJson: JSON.stringify,
        async appendFile(_path, content) {
          writes.push(content)
        },
      },
    )

    expect(released).toBe(true)
    expect(writes).toEqual([
      '{"type":"response","timestamp":"response-1","data":{"stream":true,"chunks":[{"index":1}]}}\n',
    ])
  })

  test('swallows response failures and does not create response directories', async () => {
    await expect(
      capturePromptDumpResponse(
        new Response('not-json'),
        'response-1',
        '/tmp/prompts/agent.jsonl',
        {
          parseJson: JSON.parse,
          serializeJson: JSON.stringify,
          appendFile: async () => {
            throw new Error('should not append')
          },
        },
      ),
    ).resolves.toBeUndefined()

    const root = await mkdtemp(join(tmpdir(), 'prompt-dump-response-'))
    temporaryDirectories.push(root)
    const missingParentPath = join(root, 'missing', 'agent.jsonl')
    await expect(
      appendPromptDumpResponse(missingParentPath, 'response\n'),
    ).rejects.toThrow()
  })

  test('appends response content when the parent directory exists', async () => {
    const root = await mkdtemp(join(tmpdir(), 'prompt-dump-response-'))
    temporaryDirectories.push(root)
    const filePath = join(root, 'agent.jsonl')

    await appendPromptDumpResponse(filePath, 'first\n')
    await appendPromptDumpResponse(filePath, 'second\n')

    expect(await readFile(filePath, 'utf8')).toBe('first\nsecond\n')
  })
})
