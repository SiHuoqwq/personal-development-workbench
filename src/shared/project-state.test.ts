import { describe, expect, it } from 'vitest'
import {
  activateTask,
  addTask,
  completeTask,
  createResumeSnapshot,
  createProjectRecord,
  pauseProject,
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
})
