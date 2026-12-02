import { describe, expect, it } from 'vitest'
import { createProjectRecord, getWorkflowStageIds } from './workflow'
import { advanceStage, confirmStage } from './project-state'

describe('workflow stages', () => {
  it('exposes the ten standard stages in order', () => {
    expect(getWorkflowStageIds()).toEqual([
      'problem-definition',
      'solution-comparison',
      'solution-confirmation',
      'task-breakdown',
      'implementation',
      'actual-use',
      'feedback',
      'modification',
      'validation',
      'delivery-or-iteration',
    ])
  })

  it('requires explicit confirmation before advancing a stage', () => {
    const project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')

    expect(() => advanceStage(project, 'problem-definition')).toThrow('Stage requires explicit confirmation')

    const confirmed = confirmStage(project, 'problem-definition', '问题和成功标准已确认')
    const advanced = advanceStage(confirmed, 'problem-definition')

    expect(advanced.currentStageId).toBe('solution-comparison')
    expect(advanced.stages.find((stage) => stage.id === 'problem-definition')?.status).toBe('completed')
    expect(advanced.stages.find((stage) => stage.id === 'solution-comparison')?.status).toBe('in-progress')
  })
})
