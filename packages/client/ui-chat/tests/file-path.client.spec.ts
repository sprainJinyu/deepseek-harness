import { describe, expect, it, vi } from 'vitest'
import { locateSessionFile, type StatFile } from '../src/client/file-path.ts'

/** A stat that answers for exactly the paths listed. */
function statOf(...paths: readonly string[]): StatFile & { calls: string[] } {
  const found = new Set(paths)
  const calls: string[] = []
  const stat = (path: string) => {
    calls.push(path)
    return Promise.resolve(found.has(path) ? path : undefined)
  }
  return Object.assign(stat, { calls })
}

describe('locateSessionFile', () => {
  it('opens a path that exists under the working directory unchanged', async () => {
    const stat = statOf('/repo/agents/role/doc.md')
    await expect(locateSessionFile('/repo/agents/role', 'doc.md', stat)).resolves.toBe('/repo/agents/role/doc.md')
    expect(stat.calls).toEqual(['/repo/agents/role/doc.md'])
  })

  it('finds a link written against the tree root above the working directory', async () => {
    const stat = statOf('/repo/0-notes/doc.md')
    await expect(locateSessionFile('/repo/agents/role', '0-notes/doc.md', stat)).resolves.toBe('/repo/0-notes/doc.md')
    expect(stat.calls).toEqual([
      '/repo/agents/role/0-notes/doc.md',
      '/repo/agents/0-notes/doc.md',
      '/repo/0-notes/doc.md',
    ])
  })

  it('prefers the nearest ancestor when the same relative path exists twice', async () => {
    const stat = statOf('/repo/agents/0-notes/doc.md', '/repo/0-notes/doc.md')
    await expect(locateSessionFile('/repo/agents/role', '0-notes/doc.md', stat)).resolves.toBe('/repo/agents/0-notes/doc.md')
  })

  it('keeps the original path when nothing above the working directory matches', async () => {
    const stat = statOf()
    await expect(locateSessionFile('/repo/agents/role', '0-notes/doc.md', stat)).resolves.toBe('/repo/agents/role/0-notes/doc.md')
    expect(stat.calls).toEqual([
      '/repo/agents/role/0-notes/doc.md',
      '/repo/agents/0-notes/doc.md',
      '/repo/0-notes/doc.md',
    ])
  })

  it('stops searching after the configured ancestor depth', async () => {
    const stat = statOf('/repo/0-notes/doc.md')
    await expect(locateSessionFile('/repo/a/b/c/d', '0-notes/doc.md', stat)).resolves.toBe('/repo/a/b/c/d/0-notes/doc.md')
    expect(stat.calls).toEqual([
      '/repo/a/b/c/d/0-notes/doc.md',
      '/repo/a/b/c/0-notes/doc.md',
      '/repo/a/b/0-notes/doc.md',
      '/repo/a/0-notes/doc.md',
    ])
  })

  it('leaves an absolute path outside the working directory alone', async () => {
    const stat = vi.fn<StatFile>(() => Promise.resolve(undefined))
    await expect(locateSessionFile('/repo/agents/role', '/elsewhere/doc.md', stat)).resolves.toBe('/elsewhere/doc.md')
    expect(stat).not.toHaveBeenCalled()
  })

  it('leaves a destination without a working directory alone', async () => {
    const stat = vi.fn<StatFile>(() => Promise.resolve(undefined))
    await expect(locateSessionFile(undefined, 'doc.md', stat)).resolves.toBe('doc.md')
    expect(stat).not.toHaveBeenCalled()
  })
})
