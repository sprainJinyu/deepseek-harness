// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MarkdownText } from './markdown-test-components.tsx'

afterEach(cleanup)

describe('GitHub Alerts in MarkdownText', () => {
  it('renders [!NOTE] as an AlertBlock with note styling and icon', () => {
    const md = '> [!NOTE]\n> This is an important note.'
    const { container } = render(<MarkdownText text={md} />)

    const alert = container.querySelector('[data-alert-type="note"]')
    expect(alert).not.toBeNull()
    expect(alert?.getAttribute('role')).toBe('note')
    expect(alert?.textContent).toContain('Note')
    expect(alert?.textContent).toContain('This is an important note.')
    // Must NOT contain the raw token
    expect(alert?.textContent).not.toContain('[!NOTE]')
  })

  it('renders all 5 alert types: tip, important, warning, caution', () => {
    const types = ['tip', 'important', 'warning', 'caution'] as const
    for (const type of types) {
      const token = type.toUpperCase()
      const md = `> [!${token}]\n> Alert message for ${type}.`
      const { container } = render(<MarkdownText text={md} />)

      const alert = container.querySelector(`[data-alert-type="${type}"]`)
      expect(alert).not.toBeNull()
      expect(alert?.textContent).toContain(`Alert message for ${type}.`)
      expect(alert?.textContent).not.toContain(`[!${token}]`)
    }
  })

  it('handles case-insensitivity: [!note], [!Warning]', () => {
    const md = '> [!note]\n> Lowercase note.\n\n> [!Warning]\n> Mixed case warning.'
    const { container } = render(<MarkdownText text={md} />)

    expect(container.querySelector('[data-alert-type="note"]')).not.toBeNull()
    expect(container.querySelector('[data-alert-type="warning"]')).not.toBeNull()
  })

  it('handles inline content following token on the same line', () => {
    const md = '> [!TIP] Inline tip text here'
    const { container } = render(<MarkdownText text={md} />)

    const alert = container.querySelector('[data-alert-type="tip"]')
    expect(alert).not.toBeNull()
    expect(alert?.textContent).toContain('Inline tip text here')
    expect(alert?.textContent).not.toContain('[!TIP]')
  })

  it('leaves standard blockquotes unchanged when not starting with alert token', () => {
    const md = '> Just a standard quote.\n> Second line of quote.'
    const { container } = render(<MarkdownText text={md} />)

    expect(container.querySelector('[data-alert-type]')).toBeNull()
    const blockquote = container.querySelector('blockquote')
    expect(blockquote).not.toBeNull()
    expect(blockquote?.textContent).toContain('Just a standard quote.')
  })

  it('preserves inner formatting (bold, links, code) inside alert', () => {
    const md = '> [!IMPORTANT]\n> Please check **bold text** and `inline code`.'
    const { container } = render(<MarkdownText text={md} />)

    const alert = container.querySelector('[data-alert-type="important"]')
    expect(alert).not.toBeNull()
    expect(alert?.querySelector('strong')?.textContent).toBe('bold text')
    expect(alert?.querySelector('code')?.textContent).toBe('inline code')
  })
})
