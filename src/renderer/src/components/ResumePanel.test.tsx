import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createProjectRecord } from '../../../shared/workflow'
import type { ProjectRecord } from '../../../shared/types'
import { type PlanningProject } from '../../../shared/project-planning'
import ResumePanel from './ResumePanel'

function makeProject(): ProjectRecord {
  const project = createProjectRecord('project-1', '工作台', 'F:/workspace')
  project.currentTaskId = 'task-1'
  project.tasks.push({
    id: 'task-1',
    title: '补充恢复流程',
    description: '',
    stageId: 'problem-definition',
    completionCriteria: '可以重新打开并继续',
    status: 'in-progress',
    dependencies: [],
    createdAt: '2026-12-03T09:00:00.000Z',
    updatedAt: '2026-12-03T09:00:00.000Z',
    completedAt: null,
    completionNote: null,
  })
  project.activities.push({
    id: 'activity-1',
    source: 'workbench',
    tool: 'Codex',
    skills: ['systematic-debugging'],
    stageId: 'problem-definition',
    taskId: 'task-1',
    goal: '检查恢复流程',
    result: '发现需要保存下一步',
    files: [],
    nextAction: '补充测试',
    createdAt: '2026-12-03T09:30:00.000Z',
  })
  project.resumeSnapshot = {
    ...project.resumeSnapshot,
    nextAction: '补充恢复快照',
    recentFeedback: '反馈要求显示最近验证',
    recentValidation: 'passed：恢复流程通过',
    updatedAt: '2026-12-03T09:30:00.000Z',
  }
  return project
}

describe('ResumePanel', () => {
  it('shows compact resume context and saves an editable next step', async () => {
    let project = makeProject()
    const onUpdate = async (change: (current: ProjectRecord) => ProjectRecord) => {
      project = change(project)
      return true
    }
    const onContinue = () => undefined

    render(<ResumePanel project={project} stageId="problem-definition" onUpdate={onUpdate} onContinue={onContinue} />)

    expect(screen.getByText('补充恢复流程')).toBeInTheDocument()
    expect(screen.getByDisplayValue('补充恢复快照')).toBeInTheDocument()
    expect(screen.getByText('反馈要求显示最近验证')).toBeInTheDocument()
    expect(screen.getByText('通过：恢复流程通过')).toBeInTheDocument()
    expect(screen.getByText('systematic-debugging')).toBeInTheDocument()
    expect(screen.getByText(/更新于 \d+月\d+日 \d{2}:\d{2}/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('项目下一步'), { target: { value: '  先补充保存测试  ' } })
    fireEvent.click(screen.getByRole('button', { name: '保存下一步' }))

    expect(await screen.findByText('已保存')).toBeInTheDocument()
    expect((project as PlanningProject).nextStep).toBe('先补充保存测试')
  })

  it('invokes onContinue from the resume action', () => {
    const onContinue = vi.fn()
    render(
      <ResumePanel project={makeProject()} stageId="problem-definition" onUpdate={async () => true} onContinue={onContinue} />,
    )

    fireEvent.click(screen.getByRole('button', { name: '继续当前工作' }))

    expect(onContinue).toHaveBeenCalledOnce()
  })
})
