import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createProjectRecord } from '../../../shared/workflow'
import type { ProjectRecord } from '../../../shared/types'
import StageDecision from './StageDecision'
import { type PlanningProject } from '../../../shared/project-planning'

function makeProject(): ProjectRecord {
  return createProjectRecord('project-1', '工作台', 'F:/workspace')
}

describe('StageDecision', () => {
  it('saves the structured problem definition through onUpdate', async () => {
    let project = makeProject()
    const onUpdate = async (change: (current: ProjectRecord) => ProjectRecord) => {
      project = change(project)
      return true
    }

    render(<StageDecision project={project} stageId="problem-definition" onUpdate={onUpdate} />)
    fireEvent.change(screen.getByLabelText('要解决的问题'), { target: { value: '上下文容易丢失' } })
    fireEvent.change(screen.getByLabelText('目标用户'), { target: { value: '独立开发者' } })
    fireEvent.change(screen.getByLabelText('使用场景'), { target: { value: '暂停后重新打开' } })
    fireEvent.change(screen.getByLabelText('成功标准'), { target: { value: '五分钟内恢复' } })
    fireEvent.click(screen.getByRole('button', { name: '保存问题定义' }))

    expect(await screen.findByText('已保存')).toBeInTheDocument()
    expect((project as PlanningProject).planning?.problemDefinition).toEqual({
      problem: '上下文容易丢失',
      targetUser: '独立开发者',
      scenario: '暂停后重新打开',
      successCriteria: '五分钟内恢复',
    })
  })

  it('does not show a planning panel for a later standard stage', () => {
    const project = makeProject()

    const { container } = render(
      <StageDecision project={project} stageId="implementation" onUpdate={async () => true} />,
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('persists compared options and the selected rationale', async () => {
    let project = makeProject()
    const onUpdate = async (change: (current: ProjectRecord) => ProjectRecord) => {
      project = change(project)
      return true
    }

    render(<StageDecision project={project} stageId="solution-comparison" onUpdate={onUpdate} />)
    fireEvent.change(screen.getByLabelText('新方案名称'), { target: { value: '结构化工作流' } })
    fireEvent.click(screen.getByRole('button', { name: '添加方案' }))
    fireEvent.change(screen.getByLabelText('方案 1 优点'), { target: { value: '信息集中\n容易恢复' } })
    fireEvent.change(screen.getByLabelText('方案 1 缺点'), { target: { value: '需要持续记录' } })
    fireEvent.change(screen.getByLabelText('当前选择'), { target: { value: screen.getByRole('option', { name: '结构化工作流' }).getAttribute('value') } })
    fireEvent.change(screen.getByLabelText('选择理由'), { target: { value: '符合项目需要的恢复能力' } })
    fireEvent.click(screen.getByRole('button', { name: '保存方案决策' }))

    expect(await screen.findByText('已保存')).toBeInTheDocument()
    expect((project as PlanningProject).planning?.options).toEqual([
      {
        id: expect.any(String),
        name: '结构化工作流',
        pros: ['信息集中', '容易恢复'],
        cons: ['需要持续记录'],
      },
    ])
    expect((project as PlanningProject).planning?.chosenOptionRationale).toBe('符合项目需要的恢复能力')
  })
})
