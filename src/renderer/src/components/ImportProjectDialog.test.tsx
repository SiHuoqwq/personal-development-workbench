import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ImportProjectDialog from './ImportProjectDialog'

describe('import project dialog', () => {
  it('passes the optional starting stage selected by the user', () => {
    const onPickFolder = vi.fn()

    render(
      <ImportProjectDialog
        open
        busy={false}
        onClose={vi.fn()}
        onPickFolder={onPickFolder}
      />,
    )

    fireEvent.change(screen.getByLabelText('从哪个阶段开始'), { target: { value: 'implementation' } })
    fireEvent.click(screen.getByRole('button', { name: '选择项目文件夹' }))

    expect(onPickFolder).toHaveBeenCalledWith('implementation')
  })
})
