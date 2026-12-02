import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { activateTask, addTask } from '../../../shared/project-state'
import { createProjectRecord } from '../../../shared/workflow'
import StageDetail from './StageDetail'

describe('stage detail confirmation gates', () => {
  it('requires a completion note before completing the current task', () => {
    let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    project = addTask(project, {
      title: '记录当前任务',
      stageId: 'problem-definition',
      completionCriteria: '任务完成条件已满足',
    })
    project = activateTask(project, project.tasks[0].id)
    const onCompleteTask = vi.fn()

    render(
      <StageDetail
        project={project}
        stageId="problem-definition"
        onAddTask={vi.fn()}
        onActivateTask={vi.fn()}
        onCompleteTask={onCompleteTask}
        onConfirmStage={vi.fn()}
        onAdvanceStage={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '完成' }))

    expect(screen.getByLabelText('完成说明')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '确认完成' })).toBeInTheDocument()
    expect(onCompleteTask).not.toHaveBeenCalled()
  })
})
