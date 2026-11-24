/** Gesture-time path resolution for Chat-owned file references. */
import type { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { resolveWorkspacePath } from '@deepseek-ai/dsh-util-workspace-path'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
// Merges the generated `workspaceFiles` namespace into the Remote face.
import type {} from '@deepseek-ai/dsh-api-workspace-files/remote'

/**
 * How many directories above the Session root one relative link may search.
 *
 * A Session that works in a subdirectory — a monorepo package, or a role folder
 * such as `agents/<role>` — still writes links against the tree's own root, and
 * those links are clicked while that Session is the one addressed. Searching the
 * nearest ancestors recovers the file the author meant without changing what an
 * existing path resolves to.
 */
const ANCESTOR_DEPTH = 3

/**
 * Ask the Host for the resolved absolute path of one regular file.
 * @param path - absolute or workspace-relative path.
 * @returns The file's symlink-resolved absolute path, or undefined when no regular file is there.
 */
export type StatFile = (path: string) => Promise<string | undefined>

/**
 * Bind path resolution to the originating Session without capturing its current directory.
 * @param ctx - Chat plugin context.
 * @param sessionId - Original Session identity.
 * @returns Resolver using the live working directory, falling back to the workspace root.
 */
export function sessionFilePath(ctx: Context, sessionId: SessionId): (path: string) => string {
  return (path) => {
    const cwd = ctx.sessions.list.getSnapshot().byId[sessionId]?.cwd
    const current = ctx.sessions.binding(sessionId)?.session.projections.faceOf('workingDirectory').getSnapshot() as string | null | undefined
    return resolveWorkspacePath(current ?? cwd, path)
  }
}

/** The workspace-files namespace, as the Remote exposes it to an injected reader. */
export type WorkspaceFilesStat = Context['remote']['workspaceFiles']

/**
 * Bind one Host existence check for a Session's workspace.
 *
 * The namespace arrives from the caller's injected scope rather than from a
 * context read: a namespaced Remote is guarded by `inject`, so a deployment
 * that mounts none must leave this absent instead of failing the click.
 * @param files - Injected `remote.workspaceFiles`, or undefined when the deployment has none.
 * @param sessionId - Session whose workspace root resolves the path.
 * @returns Stat used by {@link locateSessionFile}; a failed call or a non-file target reads as absent.
 */
export function workspaceFileStat(files: WorkspaceFilesStat | undefined, sessionId: SessionId): StatFile {
  return async (path) => {
    if (files === undefined) return undefined
    // A refused or unreachable Host must not turn a click into an exception: an
    // absent answer keeps the original path and its own failure line.
    const result = await files.stat.call(files, sessionId, path).catch(() => undefined)
    return result?.ok === true ? result.value.absolutePath : undefined
  }
}

/**
 * Resolve one clicked link, then search above the Session root when it is missing.
 *
 * The first candidate is exactly what the Session itself resolves, so a path that
 * exists keeps its meaning. Only a missing file moves the search upward, nearest
 * ancestor first, and the original path is returned when nothing is found — the
 * caller's existing not-found handling stays the fallback.
 * @param base - Directory the link is resolved against: the live working directory, else the workspace root.
 * @param path - Clicked destination, absolute or relative to `base`.
 * @param stat - Host existence check returning the resolved absolute path.
 * @returns The path to open.
 */
export async function locateSessionFile(
  base: string | undefined,
  path: string,
  stat: StatFile,
): Promise<string> {
  const resolved = resolveWorkspacePath(base, path)
  const root = base?.replace(/[/\\]+$/, '')
  if (root === undefined || root === '') return resolved
  const separator = root.includes('\\') && !root.includes('/') ? '\\' : '/'
  if (separator === '/' && !resolved.startsWith(`${root}/`)) return resolved
  if (separator === '\\' && !resolved.startsWith(`${root}\\`)) return resolved
  const tail = resolved.slice(root.length + 1)
  if (tail === '') return resolved
  let directory = root
  for (let depth = 0; ; depth += 1) {
    const candidate = depth === 0 ? resolved : `${directory}${separator}${tail}`
    const found = await stat(candidate)
    if (found !== undefined) return found
    if (depth >= ANCESTOR_DEPTH) return resolved
    const parent = directory.replace(/[/\\][^/\\]+$/, '')
    if (parent === directory || parent === '') return resolved
    directory = parent
  }
}
