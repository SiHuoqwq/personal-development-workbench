import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createProjectRecord } from '../../../shared/workflow'
import type { ArtifactRecord, FeedbackInput, ValidationInput } from '../../../shared/types'
import FeedbackPanel from './FeedbackPanel'
import ValidationPanel from './ValidationPanel'

const artifact: ArtifactRecord = {
  id: 'artifact-1',
  projectId: 'p-1',
  name: 'feedback.png',
  localPath: 'C:\\workbench\\feedback.png',
  originalPath: 'C:\\screenshots\\feedback.png',
  mediaType: 'image/png',
  stageId: 'actual-use',
  taskId: null,
  createdAt: new Date().toISOString(),
}

describe('feedback and validation panels', () => {
  it('records feedback with a copied screenshot', async () => {
    const onAdd = vi.fn<(input: FeedbackInput) => void>()
    const onAttach = vi.fn().mockResolvedValue(artifact)
    render(
      <FeedbackPanel
        project={createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')}
        stageId="actual-use"
        onAdd={onAdd}
        onAttach={onAttach}
      />,
    )

    fireEvent.change(screen.getByLabelText('反馈摘要'), { target: { value: '按钮太难找' } })
    fireEvent.change(screen.getByLabelText('复现步骤'), { target: { value: '打开项目首页' } })
    fireEvent.change(screen.getByLabelText('期望结果'), { target: { value: '入口清晰可见' } })
    fireEvent.click(screen.getByRole('button', { name: '添加截图' }))
    expect(await screen.findByText('feedback.png')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '保存反馈' }))

    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      summary: '按钮太难找',
      artifactIds: ['artifact-1'],
    }))
  })

  it('records a validation result with notes', () => {
    const onAdd = vi.fn<(input: ValidationInput) => void>()
    render(
      <ValidationPanel
        project={createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')}
        stageId="validation"
        onAdd={onAdd}
        onAttach={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('验证结果'), { target: { value: 'needs-iteration' } })
    fireEvent.change(screen.getByLabelText('验证说明'), { target: { value: '仍需调整移动端布局' } })
    fireEvent.click(screen.getByRole('button', { name: '保存验证' }))

    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      result: 'needs-iteration',
      notes: '仍需调整移动端布局',
    }))
  })
})
