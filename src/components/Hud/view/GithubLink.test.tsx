/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GithubLink } from './GithubLink.tsx'

afterEach(() => {
  cleanup()
})

describe('GithubLink', () => {
  it('opens the repository in a new tab with a safe rel', () => {
    render(<GithubLink />)

    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/marcelb-dev/orbital-view')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })
})
