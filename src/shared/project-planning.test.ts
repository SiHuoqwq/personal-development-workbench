import { describe, expect, it } from 'vitest'
import { createProjectRecord } from './workflow'
import {
  createPlanningRecord,
  saveNextStep,
  savePlanningRecord,
  type PlanningProject,
  type PlanningRecord,
} from './project-planning'

describe('project planning persistence helpers', () => {
  it('saves structured planning data on the project', () => {
    const project = createProjectRecord('project-1', '工作台', 'F:/workspace')
    const planning: PlanningRecord = {
      problemDefinition: {
        problem: '开发过程容易丢失上下文',
        targetUser: '独立开发者',
        scenario: '暂停项目几天后重新打开',
        successCriteria: '五分钟内能恢复并开始下一步',
      },
      options: [
        {
          id: 'option-a',
          name: '结构化工作流',
          pros: ['信息集中'],
          cons: ['需要记录'],
        },
      ],
      chosenOptionId: 'option-a',
      chosenOptionRationale: '更容易在多个项目之间保持上下文',
      updatedAt: '2026-12-03T10:00:00.000Z',
    }

    const nextProject = savePlanningRecord(project, planning)

    expect((nextProject as PlanningProject).planning).toMatchObject({
      ...planning,
      updatedAt: expect.any(String),
    })
    expect(nextProject.updatedAt).toEqual(expect.any(String))
  })

  it('trims and persists the project-level next step', () => {
    const project = createProjectRecord('project-1', '工作台', 'F:/workspace')

    const nextProject = saveNextStep(project, '  补充恢复面板测试  ')

    expect((nextProject as PlanningProject).nextStep).toBe('补充恢复面板测试')
  })

  it('creates an empty planning record for the early decision stages', () => {
    expect(createPlanningRecord()).toEqual({
      problemDefinition: {
        problem: '',
        targetUser: '',
        scenario: '',
        successCriteria: '',
      },
      options: [],
      chosenOptionId: null,
      chosenOptionRationale: '',
      updatedAt: expect.any(String),
    })
  })
})
