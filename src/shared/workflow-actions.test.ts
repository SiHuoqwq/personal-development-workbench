import { describe, expect, it } from 'vitest'
import { addCustomStage, completeDelivery, startNewIteration } from './workflow-actions'
import { createProjectRecord } from './workflow'
import { addValidation, confirmStage, advanceStage } from './project-state'

describe('workflow actions', () => {
  it('inserts a custom stage after the requested stage and reindexes later stages', () => {
    const project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')

    const updated = addCustomStage(project, {
      title: '浏览器检查',
      description: '确认主要浏览器中的关键路径。',
      afterStageId: 'actual-use',
    })

    expect(updated.stages.map((stage) => stage.title)).toEqual([
      '问题定义',
      '方案比较',
      '方案确认',
      '任务拆解',
      '实现',
      '实际使用',
      '浏览器检查',
      '反馈',
      '修改',
      '验证',
      '交付或继续迭代',
    ])
    expect(updated.stages.find((stage) => stage.title === '浏览器检查')?.custom).toBe(true)
    expect(updated.stages.find((stage) => stage.id === 'feedback')?.order).toBe(7)
  })

  it('completes the confirmed final stage and project without changing its records', () => {
    let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    project = {
      ...project,
      currentStageId: 'delivery-or-iteration',
      stages: project.stages.map((stage) => stage.id === 'delivery-or-iteration'
        ? { ...stage, status: 'completed', confirmedAt: '2026-12-03T00:00:00.000Z' }
        : stage),
      tasks: [],
    }
    const historyCount = project.history.length

    const completed = completeDelivery(project)

    expect(completed.status).toBe('completed')
    expect(completed.history).toHaveLength(historyCount + 1)
    expect(completed.tasks).toEqual(project.tasks)
  })

  it('starts a new iteration by resetting stage progress while retaining historical records', () => {
    let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    project = {
      ...project,
      status: 'completed',
      currentStageId: 'delivery-or-iteration',
      currentTaskId: 'task-old',
      tasks: [{
        id: 'task-old',
        title: '旧任务',
        description: '',
        stageId: 'implementation',
        completionCriteria: '完成',
        status: 'completed',
        dependencies: [],
        createdAt: '2026-12-03T00:00:00.000Z',
        updatedAt: '2026-12-03T00:00:00.000Z',
        completedAt: '2026-12-03T00:00:00.000Z',
        completionNote: '已完成',
      }],
      validations: [{
        id: 'validation-old',
        stageId: 'validation',
        taskId: null,
        result: 'passed',
        notes: '旧验证',
        artifactIds: [],
        createdAt: '2026-12-03T00:00:00.000Z',
      }],
    }
    const historyCount = project.history.length

    const next = startNewIteration(project)

    expect(next.status).toBe('active')
    expect(next.currentStageId).toBe('problem-definition')
    expect(next.currentTaskId).toBeNull()
    expect(next.stages[0].status).toBe('in-progress')
    expect(next.stages[0].confirmedAt).toBeNull()
    expect(next.stages.slice(1).every((stage) => stage.status === 'not-started')).toBe(true)
    expect(next.tasks).toEqual(project.tasks)
    expect(next.validations).toEqual(project.validations)
    expect(next.history).toHaveLength(historyCount + 1)
    const reviewing = { ...next, currentStageId: 'validation' }
    expect(() => confirmStage(reviewing, 'validation')).toThrow('本轮验证')
    const passed = addValidation(reviewing, { stageId: 'validation', result: 'passed', notes: '本轮复验' })
    const confirmed = confirmStage(passed, 'validation')
    expect(advanceStage(confirmed, 'validation').currentStageId).toBe('delivery-or-iteration')
    const failed = addValidation(confirmed, { stageId: 'validation', result: 'failed', notes: '回归未通过' })
    expect(() => advanceStage(failed, 'validation')).toThrow('本轮验证')
  })
})
