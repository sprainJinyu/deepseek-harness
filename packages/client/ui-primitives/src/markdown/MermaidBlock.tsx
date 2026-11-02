import { memo, useCallback, useEffect, useId, useRef, useState } from 'react'
import clsx from 'clsx'
import { writeClipboard } from '../clipboard.ts'
import css from './MermaidBlock.module.css'

export interface MermaidBlockProps {
  code: string
  streaming?: boolean | undefined
  className?: string | undefined
  copyLabel?: string | undefined
  copiedLabel?: string | undefined
}

let mermaidInstance: typeof import('mermaid').default | null = null
let mermaidPromise: Promise<typeof import('mermaid').default> | null = null

async function loadMermaid(): Promise<typeof import('mermaid').default> {
  if (mermaidInstance !== null) return mermaidInstance
  if (mermaidPromise !== null) return mermaidPromise

  mermaidPromise = import('mermaid').then((m) => {
    const instance = m.default
    const isDark = typeof document !== 'undefined'
      && document.documentElement.getAttribute('data-theme') !== 'light'
      && !document.body.classList.contains('light')

    instance.initialize({
      startOnLoad: false,
      theme: isDark ? 'dark' : 'default',
      securityLevel: 'loose',
      fontFamily: 'inherit',
      suppressErrorRendering: true,
    })
    mermaidInstance = instance
    return instance
  })
  return mermaidPromise
}

export const MermaidBlock = memo(function MermaidBlock({
  code,
  streaming = false,
  className,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
}: MermaidBlockProps) {
  const trimmed = code.endsWith('\n') ? code.slice(0, -1) : code
  const rawId = useId()
  const renderId = useRef(`mermaid-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}-${Math.random().toString(36).slice(2, 7)}`).current

  const [mode, setMode] = useState<'diagram' | 'code'>('diagram')
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  const renderDiagram = useCallback(async (content: string) => {
    if (typeof document === 'undefined') return
    if (!content.trim()) {
      setSvg(null)
      setError(null)
      return
    }

    setLoading(true)
    try {
      const mermaid = await loadMermaid()
      // Clean up any stale error elements mermaid might have left behind
      document.getElementById(renderId)?.remove()
      document.getElementById(`d${renderId}`)?.remove()

      const { svg: renderedSvg } = await mermaid.render(renderId, content)
      setSvg(renderedSvg)
      setError(null)
    } catch (err) {
      document.getElementById(renderId)?.remove()
      document.getElementById(`d${renderId}`)?.remove()
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      setMode('code')
    } finally {
      setLoading(false)
    }
  }, [renderId])

  useEffect(() => {
    if (streaming) return
    void renderDiagram(trimmed)
  }, [trimmed, streaming, renderDiagram])

  const onCopy = useCallback(() => {
    if (copied) return
    void writeClipboard(trimmed).then((ok) => {
      if (!ok) return
      setCopied(true)
      window.setTimeout(() => { setCopied(false) }, 1000)
    })
  }, [copied, trimmed])

  return (
    <div className={clsx(css.card, 'md-mermaid-block', className)}>
      <div className={css.toolbar}>
        <div className={css.tabs}>
          <button
            type="button"
            className={css.tab}
            data-active={mode === 'diagram'}
            onClick={() => setMode('diagram')}
          >
            图表
          </button>
          <button
            type="button"
            className={css.tab}
            data-active={mode === 'code'}
            onClick={() => setMode('code')}
          >
            源码
          </button>
        </div>

        <div className={css.actions}>
          {streaming && <span style={{ opacity: 0.7, fontSize: 11 }}>生成中...</span>}
          <button type="button" className={css.button} onClick={onCopy}>
            {copied ? copiedLabel : copyLabel}
          </button>
        </div>
      </div>

      {error !== null && (
        <div className={css.errorBanner}>
          <span>⚠️ 图表语法解析失败，已切换至源码模式：{error}</span>
        </div>
      )}

      {mode === 'diagram' && (
        <div className={css.viewport}>
          {streaming ? (
            <div className={css.loading}>
              <span>图表生成中...</span>
            </div>
          ) : loading && svg === null ? (
            <div className={css.loading}>
              <span>渲染中...</span>
            </div>
          ) : svg !== null ? (
            <div
              style={{ width: '100%', display: 'flex', justifyContent: 'center' }}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <pre className={css.rawCode}><code>{trimmed}</code></pre>
          )}
        </div>
      )}

      {mode === 'code' && (
        <pre className={css.rawCode}>
          <code>{trimmed}</code>
        </pre>
      )}
    </div>
  )
})
