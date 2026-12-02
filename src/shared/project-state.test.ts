import { describe, expect, it } from 'vitest'
import {
  activateTask,
  addTask,
  completeTask,
  createResumeSnapshot,
  createProjectRecord,
  pauseProject,
  addFeedback,
  addValidation,
  recordAiActivity,
} from './project-state'

describe('project state', () => {
  it('keeps one current task and records task completion', () => {
    let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    project = addTask(project, {
      title: '整理方案',
      stageId: 'solution-comparison',
      completionCriteria: '候选方案已记录',
    })
    project = addTask(project, {
      title: '补充约束',
      stageId: 'solution-comparison',
      completionCriteria: '约束已记录',
    })

    const firstTask = project.tasks[0]
    const secondTask = project.tasks[1]
    project = activateTask(project, firstTask.id)
    project = activateTask(project, secondTask.id)

    expect(project.currentTaskId).toBe(secondTask.id)
    expect(project.tasks.find((task) => task.id === firstTask.id)?.status).toBe('not-started')

    project = completeTask(project, secondTask.id, '任务已完成')

    expect(project.currentTaskId).toBeNull()
    expect(project.tasks.find((task) => task.id === secondTask.id)?.status).toBe('completed')
  })

  it('creates a resume snapshot after the project is paused', () => {
    let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    project = addTask(project, {
      title: '准备恢复页',
      stageId: 'problem-definition',
      completionCriteria: '显示下一步动作',
    })
    project = activateTask(project, project.tasks[0].id)
    project = pauseProject(project, '等待用户补充截图')

    const snapshot = createResumeSnapshot(project)

    expect(project.status).toBe('paused')
    expect(snapshot.currentTask).toBe('准备恢复页')
    expect(snapshot.nextAction).toBe('等待用户补充截图')
    expect(snapshot.waitingFor).toBe('用户')
  })

  it('keeps AI work, feedback, and validation associated with a stage and task', () => {
    let project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    project = addTask(project, {
      title: '验证反馈闭环',
      stageId: 'implementation',
      completionCriteria: '反馈和验证都能回溯',
    })
    const taskId = project.tasks[0].id

    project = recordAiActivity(project, {
      source: 'external',
      tool: 'DSH',
      skills: ['systematic-debugging'],
      stageId: 'implementation',
      taskId,
      goal: '定位界面问题',
      result: '找到布局溢出原因',
      files: ['src/App.tsx'],
      nextAction: '实际使用并截图反馈',
    })
    project = addFeedback(project, {
      stageId: 'implementation',
      taskId,
      summary: '窄窗口下按钮溢出',
      reproductionSteps: '打开窄窗口',
      expectedResult: '按钮仍可操作',
      artifactIds: ['artifact-1'],
    })
    project = addValidation(project, {
      stageId: 'implementation',
      taskId,
      result: 'passed',
      notes: '按钮可操作',
      artifactIds: ['artifact-2'],
    })

    expect(project.activities[0]).toMatchObject({ tool: 'DSH', stageId: 'implementation', taskId })
    expect(project.feedback[0]).toMatchObject({ summary: '窄窗口下按钮溢出', artifactIds: ['artifact-1'] })
    expect(project.validations[0]).toMatchObject({ result: 'passed', artifactIds: ['artifact-2'] })
    expect(project.history.map((entry) => entry.type)).toEqual(expect.arrayContaining([
      'ai-activity-recorded',
      'feedback-added',
      'validation-recorded',
    ]))
    expect(project.resumeSnapshot.recentAiTools).toContain('DSH')
  })
})
