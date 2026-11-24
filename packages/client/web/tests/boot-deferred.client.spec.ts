// @vitest-environment jsdom
/**
 * Deferred client tier: the roster split, its post-paint adoption trigger, the
 * HMR path that replaces an adopted row, and the degrade path that trades a blank
 * page for a slower one when a deferred row owns a service an eager row injects.
 */
import type { Context } from '@deepseek-ai/cordis'
import * as modulesClient from '@deepseek-ai/dsh-client-modules/client'
import type {
  ClientBundleRegistration, ClientModuleCreateOptions, ClientModuleLoaderTarget, DshWindow, WebBootEntry,
} from '@deepseek-ai/dsh-client-modules/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppWebEntry } from '../src/boot.ts'

const MODULES_ID = '@deepseek-ai/dsh-client-modules'
const RENDERER_ID = 'renderer'
const LATE_ID = 'late'
const win = globalThis as DshWindow

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  delete win.__DSH_BOOT__
  delete win.__ModuleLoader__
  document.body.innerHTML = ''
})

/** Install the facade the Host injects ahead of the entry, with a live registration target. */
function installFacade(): ClientModuleLoaderTarget {
  const pendingQueue: ClientBundleRegistration[] = []
  const target: ClientModuleLoaderTarget = {
    mode: 'queue',
    pendingQueue,
    load: (registration) => { pendingQueue.push(registration) },
    create: (options: ClientModuleCreateOptions) => modulesClient.createClientModuleSystem(target, {
      id: MODULES_ID,
      exports: modulesClient as Record<string, unknown>,
    }, options),
  }
  win.__ModuleLoader__ = target
  return target
}

/** One registered plugin that mounts the application and records the mount. */
function rendererPlugin(mounted: () => void): ClientBundleRegistration {
  return {
    id: RENDERER_ID,
    factory: () => ({
      apply: (ctx: Context) => { ctx.reflect.provide('uiRenderer', { mount: () => { mounted(); return () => {} } }) },
    }),
  }
}

/** Graph with one eager row and one deferred row, each with its own batch URL. */
function graph(consumer?: { inject: string[] }): { eager: WebBootEntry[]; boot: Record<string, unknown> } {
  const entries: WebBootEntry[] = [
    { id: RENDERER_ID, url: '/renderer.js?rev=1', rev: '1' },
    ...consumer === undefined ? [] : [{ id: 'consumer', url: '/consumer.js?rev=1', rev: '1', inject: consumer.inject }],
  ]
  return {
    eager: entries,
    boot: {
      rev: 'graph',
      entries: [...entries, { id: LATE_ID, url: '/late.js?rev=1', rev: '1' }],
      batches: [
        { phase: 'application', url: '/application.js', rev: 'b1', entries: entries.map(row => row.id) },
        { phase: 'deferred', url: '/deferred.js', rev: 'b2', entries: [LATE_ID] },
      ],
    },
  }
}


/**
 * Bundle transport that registers only the ids its own URL carries: the eager
 * batch, the deferred batch, and the one-row URL HMR falls back to.
 */
function transport(target: ClientModuleLoaderTarget, mounted: () => void, applied: string[], loaded: string[] = []) {
  return async (url: string): Promise<void> => {
    loaded.push(url)
    if (url.startsWith('/application.js')) {
      target.load(rendererPlugin(mounted))
    } else if (url.startsWith('/deferred.js')) {
      target.load({ id: LATE_ID, factory: () => ({ apply: () => { applied.push(`${LATE_ID}@deferred`) } }) })
    } else if (url.startsWith('/late.js')) {
      target.load({ id: LATE_ID, factory: () => ({ apply: () => { applied.push(`${LATE_ID}@row:${url}`) } }) })
    } else if (url.startsWith('/consumer.js')) {
      target.load({ id: 'consumer', factory: () => ({ inject: ['lateService'], apply: () => {} }) })
    }
  }
}

describe('deferred client tier', () => {
  it('keeps deferred rows off the first roster until the first gesture', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    const mounted = vi.fn()
    const applied: string[] = []
    win.__DSH_BOOT__ = graph().boot
    const loaded: string[] = []
    const entry = new AppWebEntry(container, { loadBundle: transport(target, mounted, applied, loaded) })
    try {
      await entry.run()
      expect(mounted).toHaveBeenCalledOnce()
      expect(loaded).toEqual(['/application.js'])
      expect(applied).toEqual([])

      document.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await vi.waitFor(() => { expect(applied).toEqual([`${LATE_ID}@row:/late.js?rev=1`]) })
      expect(loaded).toEqual(['/application.js', '/late.js?rev=1'])
    } finally {
      await entry.dispose()
    }
  })

  it('falls back to adopting a passive reader after the idle deadline', async () => {
    vi.useFakeTimers()
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    const mounted = vi.fn()
    const applied: string[] = []
    win.__DSH_BOOT__ = graph().boot
    const entry = new AppWebEntry(container, { loadBundle: transport(target, mounted, applied) })
    try {
      await entry.run()
      expect(applied).toEqual([])
      await vi.advanceTimersByTimeAsync(3000)
      await vi.waitFor(() => { expect(applied).toEqual([`${LATE_ID}@row:/late.js?rev=1`]) })
    } finally {
      await entry.dispose()
    }
  })

  it('replaces an adopted row on its new revision without re-creating the entry', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    const mounted = vi.fn()
    const applied: string[] = []
    win.__DSH_BOOT__ = graph().boot
    const loaded: string[] = []
    const entry = new AppWebEntry(container, { loadBundle: transport(target, mounted, applied, loaded) })
    try {
      await entry.run()
      document.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await vi.waitFor(() => { expect(applied).toEqual([`${LATE_ID}@row:/late.js?rev=1`]) })

      // HMR: the Host published a new revision for a row that was already adopted.
      const internals = entry as unknown as {
        modules: { entries: { reload(id: string, rev: string): Promise<void> } }
      }
      await internals.modules.entries.reload(LATE_ID, '2')
      expect(loaded.some(url => url.includes('/late.js') && url.includes('rev=2'))).toBe(true)
      expect(applied).toHaveLength(2)
      expect(applied[1]).toContain(`${LATE_ID}@row:`)
      expect(applied[1]).toContain('rev=2')
      expect(mounted).toHaveBeenCalledOnce()
    } finally {
      await entry.dispose()
    }
  })

  it('degrades to a full eager boot when a deferred row owns an injected service', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const container = document.createElement('div')
    document.body.append(container)
    const target = installFacade()
    const mounted = vi.fn()
    win.__DSH_BOOT__ = graph({ inject: ['lateService'] }).boot
    const entry = new AppWebEntry(container, {
      loadBundle: async (url) => {
        if (url.startsWith('/application.js')) {
          target.load(rendererPlugin(mounted))
          target.load({ id: 'consumer', factory: () => ({ inject: ['lateService'], apply: () => {} }) })
        } else {
          target.load({ id: LATE_ID, factory: () => ({ apply: (ctx: Context) => { ctx.reflect.provide('lateService', {}) } }) })
        }
      },
    })
    try {
      await entry.run()
      expect(mounted).toHaveBeenCalledOnce()
      expect(container.textContent).not.toContain('Failed to load plugins')
      expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toContain('deferred roster conflicts')
    } finally {
      await entry.dispose()
    }
  })
})
