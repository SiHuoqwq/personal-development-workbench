import { expect, it } from 'vitest'
import { createProjectRecord, addValidation, addFeedback, confirmStage } from './project-state'
import { startNewIteration } from './workflow-actions'
import { removeRecord } from './remove-record'

it('keeps past validations outside the current iteration after deletion', () => {
  const base = createProjectRecord('demo', 'Demo', '/demo')
  const input = { stageId: 'validation', result: 'passed' as const, notes: '测试' }
  const previous = addValidation(base, input)
  const next = startNewIteration({ ...previous, status: 'completed' })
  const reviewed = addValidation({ ...next, currentStageId: 'validation' }, input)
  const removed = removeRecord(reviewed, 'validations', reviewed.validations[1].id)
  expect(() => confirmStage(removed, 'validation')).toThrow('本轮验证')
  expect(removed.validations).toEqual(previous.validations)
})

it('unlinks feedback while keeping its verification and shared screenshot reference', () => {
  const base = createProjectRecord('demo', 'Demo', '/demo')
  const reported = addFeedback(base, { stageId:'feedback', summary:'反馈', reproductionSteps:'打开', expectedResult:'显示', artifactIds:['image'] })
  const verified = addValidation(reported, { stageId:'validation', result:'passed', notes:'通过', feedbackId:reported.feedback[0].id, artifactIds:['image'] })
  const updated = removeRecord(verified, 'feedback', reported.feedback[0].id)
  expect(updated.validations[0]).toMatchObject({ feedbackId: null, artifactIds:['image'] })
  expect(updated.resumeSnapshot.recentFeedback).toBeNull()
})
