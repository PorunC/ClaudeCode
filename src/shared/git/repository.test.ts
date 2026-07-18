import { describe, expect, test } from 'bun:test'
import { parseGitRemote } from './repository.js'

describe('git repository URL rules', () => {
  test('parses HTTPS, SCP-style SSH, and dotted repository names', () => {
    expect(parseGitRemote('https://github.com/owner/repo.git')).toEqual({
      host: 'github.com',
      owner: 'owner',
      name: 'repo',
    })
    expect(parseGitRemote('git@github.com:owner/repo.git')).toEqual({
      host: 'github.com',
      owner: 'owner',
      name: 'repo',
    })
    expect(parseGitRemote(' https://github.com/owner/cc.kurs.web ')).toEqual({
      host: 'github.com',
      owner: 'owner',
      name: 'cc.kurs.web',
    })
  })

  test('preserves web ports and removes SSH ports', () => {
    expect(parseGitRemote('https://ghe.example.com:8443/team/repo')).toEqual({
      host: 'ghe.example.com:8443',
      owner: 'team',
      name: 'repo',
    })
    expect(
      parseGitRemote('ssh://git@ghe.example.com:2222/team/repo.git'),
    ).toEqual({
      host: 'ghe.example.com',
      owner: 'team',
      name: 'repo',
    })
  })

  test('rejects SSH aliases and malformed remotes', () => {
    expect(parseGitRemote('git@github.com-work:owner/repo.git')).toBeNull()
    expect(parseGitRemote('owner/repo')).toBeNull()
    expect(parseGitRemote('https://github.com/owner')).toBeNull()
  })
})
