// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MarkdownText } from './markdown-test-components.tsx'

afterEach(cleanup)

describe('Mermaid in MarkdownText', () => {
  it('renders a mermaid code block inside MermaidBlock with tabs', () => {
    const md = '```mermaid\ngraph TD;\nA-->B;\n```'
    const { container } = render(<MarkdownText text={md} />)

    const block = container.querySelector('.md-mermaid-block')
    expect(block).not.toBeNull()
    expect(block?.textContent).toContain('图表')
    expect(block?.textContent).toContain('源码')
  })

  it('renders streaming mermaid as code preview with generating indicator', () => {
    const md = '```mermaid\ngraph TD;\nA'
    const { container } = render(<MarkdownText text={md} streaming />)

    const block = container.querySelector('.md-mermaid-block')
    expect(block).not.toBeNull()
    expect(block?.textContent).toContain('生成中...')
  })

  it('switches between diagram and code tabs', () => {
    const md = '```mermaid\ngraph TD;\nA-->B;\n```'
    const { container } = render(<MarkdownText text={md} />)

    const codeTab = screen.getByRole('button', { name: '源码' })
    fireEvent.click(codeTab)

    expect(codeTab.getAttribute('data-active')).toBe('true')
    expect(container.querySelector('code')?.textContent).toContain('graph TD;\nA-->B;')
  })
})
