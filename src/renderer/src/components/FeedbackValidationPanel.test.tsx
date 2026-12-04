import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createProjectRecord } from '../../../shared/workflow'
import type { ArtifactRecord, FeedbackInput, FeedbackRecord, ValidationInput, ValidationRecord } from '../../../shared/types'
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
    expect((await screen.findAllByText('feedback.png')).length).toBeGreaterThan(0)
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
      feedbackId: null,
    }))
  })

  it('shows copied screenshot previews and the modification-to-validation chain across stages', async () => {
    const feedback = {
      id: 'feedback-1',
      stageId: 'actual-use',
      taskId: null,
      summary: '按钮太难找',
      reproductionSteps: '打开项目首页',
      expectedResult: '入口清晰可见',
      artifactIds: [artifact.id],
      modificationNote: '已调整按钮位置并增加提示文案',
      createdAt: new Date().toISOString(),
    } as FeedbackRecord & { modificationNote?: string }
    const validation = {
      id: 'validation-1',
      stageId: 'validation',
      taskId: null,
      result: 'passed',
      notes: '重新运行后入口清晰可见',
      artifactIds: [],
      feedbackId: feedback.id,
      createdAt: new Date().toISOString(),
    } as ValidationRecord & { feedbackId?: string | null }
    const project = {
      ...createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo'),
      feedback: [feedback],
      validations: [validation],
      artifacts: [artifact],
    }
    const onSaveModification = vi.fn().mockResolvedValue(true)
    const readAttachment = vi.fn().mockResolvedValue('data:image/png;base64,cHJldmlldw==')

    render(
      <FeedbackPanel
        project={project}
        stageId="actual-use"
        onAdd={vi.fn()}
        onAttach={vi.fn()}
        readAttachment={readAttachment}
        onSaveModification={onSaveModification}
      />,
    )

    expect(await screen.findByRole('img', { name: '反馈截图：feedback.png' })).toHaveAttribute('src', 'data:image/png;base64,cHJldmlldw==')
    expect(screen.getByText('已调整按钮位置并增加提示文案')).toBeInTheDocument()
    expect(screen.getByText('验证：通过')).toBeInTheDocument()
    expect(screen.getByText('验证阶段：验证')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('修改说明'), { target: { value: '补充了移动端说明' } })
    fireEvent.click(screen.getByRole('button', { name: '保存修改说明' }))

    await waitFor(() => expect(onSaveModification).toHaveBeenCalledWith('feedback-1', '补充了移动端说明'))
    expect(readAttachment).toHaveBeenCalledWith('p-1', 'artifact-1')
  })

  it('relates a validation to feedback from another workflow stage', () => {
    const onAdd = vi.fn<(input: ValidationInput) => void>()
    const project = {
      ...createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo'),
      feedback: [{
        id: 'feedback-1',
        stageId: 'actual-use',
        taskId: null,
        summary: '移动端按钮遮挡',
        reproductionSteps: '打开移动端首页',
        expectedResult: '按钮完整可见',
        artifactIds: [],
        createdAt: new Date().toISOString(),
      }],
    }
    render(
      <ValidationPanel
        project={project}
        stageId="validation"
        onAdd={onAdd}
        onAttach={vi.fn()}
        readAttachment={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('关联反馈'), { target: { value: 'feedback-1' } })
    fireEvent.change(screen.getByLabelText('验证说明'), { target: { value: '已在移动端确认' } })
    fireEvent.click(screen.getByRole('button', { name: '保存验证' }))

    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      feedbackId: 'feedback-1',
    }))
    expect(screen.getByText('移动端按钮遮挡')).toBeInTheDocument()
  })

  it('clears draft feedback when the selected project changes', () => {
    const firstProject = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    const secondProject = createProjectRecord('p-2', 'Other', 'C:\\Projects\\Other')
    const { rerender } = render(
      <FeedbackPanel
        project={firstProject}
        stageId="actual-use"
        onAdd={vi.fn()}
        onAttach={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('反馈摘要'), { target: { value: '旧项目草稿' } })
    rerender(
      <FeedbackPanel
        project={secondProject}
        stageId="actual-use"
        onAdd={vi.fn()}
        onAttach={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('反馈摘要')).toHaveValue('')
  })
})
