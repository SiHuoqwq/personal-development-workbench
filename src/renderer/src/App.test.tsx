import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('workbench shell', () => {
  it('shows the workbench name and import action when no projects exist', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: '个人开发工作台' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '导入已有项目' })).toBeInTheDocument()
  })
})
