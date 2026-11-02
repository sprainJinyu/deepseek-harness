import { memo } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import css from './AlertBlock.module.css'

export type AlertType = 'note' | 'tip' | 'important' | 'warning' | 'caution'

export interface AlertBlockProps {
  type: AlertType
  children: ReactNode
  className?: string | undefined
}

function AlertIcon({ type }: { type: AlertType }) {
  switch (type) {
    case 'note':
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm6.5-.25A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75zM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
        </svg>
      )
    case 'tip':
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M8 1.5c-2.36 0-4.25 1.9-4.25 4.25 0 1.25.54 2.37 1.41 3.14.3.26.54.6.64.98l.35 1.38h3.7l.35-1.38c.1-.38.34-.72.64-.98.87-.77 1.41-1.89 1.41-3.14C12.25 3.4 10.36 1.5 8 1.5zM6.5 12.5h3v.75a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1-.75-.75v-.75z" />
        </svg>
      )
    case 'important':
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm7.25-3.5a.75.75 0 0 1 1.5 0v4a.75.75 0 0 1-1.5 0v-4zm.75 7.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
        </svg>
      )
    case 'warning':
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575L6.457 1.047zM8 5a.75.75 0 0 0-.75.75v3.5a.75.75 0 0 0 1.5 0v-3.5A.75.75 0 0 0 8 5zm0 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
        </svg>
      )
    case 'caution':
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M4.47.04A1.75 1.75 0 0 0 3.232.55L.55 3.232A1.75 1.75 0 0 0 .04 4.47v7.06c0 .464.184.91.51 1.238l2.682 2.682c.328.326.774.51 1.238.51h7.06c.464 0 .91-.184 1.238-.51l2.682-2.682c.326-.328.51-.774.51-1.238V4.47a1.75 1.75 0 0 0-.51-1.238L12.768.55A1.75 1.75 0 0 0 11.53.04H4.47zM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4zm0 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
        </svg>
      )
  }
}

const ALERT_TITLES: Record<AlertType, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
}

export const AlertBlock = memo(function AlertBlock({ type, children, className }: AlertBlockProps) {
  const title = ALERT_TITLES[type] ?? 'Note'

  return (
    <div className={clsx(css.alert, className)} data-alert-type={type} role="note">
      <div className={css.header}>
        <span className={css.icon}>
          <AlertIcon type={type} />
        </span>
        <span className={css.title}>{title}</span>
      </div>
      <div className={css.body}>
        {children}
      </div>
    </div>
  )
})
