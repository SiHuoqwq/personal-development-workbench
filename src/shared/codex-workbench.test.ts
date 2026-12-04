import { describe, expect, it } from 'vitest'
import { createProjectRecord } from './workflow'
import { applyCodexWorkbenchUpdate } from './codex-workbench'

describe('applyCodexWorkbenchUpdate', () => {
  it('writes Codex planning, tasks, feedback and validation into the project', () => {
    const project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    const next = applyCodexWorkbenchUpdate(project, 'problem-definition', {
      summary: '明确移动端入口问题',
      nextAction: '进入任务拆解',
      tasks: [{
        title: '补充问题定义',
        description: '整理用户和场景',
        completionCriteria: '问题定义字段已保存',
        dependencies: [],
        skills: [],
      }],
      workbench: {
        problemDefinition: {
          problem: '移动端入口不清晰',
          targetUser: '项目使用者',
          scenario: '首次打开项目',
          successCriteria: '入口可被快速找到',
        },
        nextStep: '进入任务拆解',
        feedback: [{
          stageId: 'actual-use',
          summary: '入口难找',
          reproductionSteps: '打开首页',
          expectedResult: '入口清晰',
        }],
        validations: [{
          stageId: 'validation',
          result: 'passed',
          notes: '已确认',
          feedbackId: null,
        }],
      },
    })

    expect(next.planning?.problemDefinition.problem).toBe('移动端入口不清晰')
    expect(next.nextStep).toBe('进入任务拆解')
    expect(next.tasks.some((task) => task.title === '补充问题定义')).toBe(true)
    expect(next.feedback[0]?.summary).toBe('入口难找')
    expect(next.validations[0]?.result).toBe('passed')
  })
})
