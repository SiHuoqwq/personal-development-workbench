import { createResumeSnapshot, currentIterationValidations } from './project-state'
import type { ProjectRecord } from './types'

export type RecordList = 'tasks' | 'activities' | 'feedback' | 'validations' | 'artifacts'

export function removeRecord(project: ProjectRecord, list: RecordList, id: string): ProjectRecord {
  if (!project[list].some(item => item.id === id)) return project
  const updated = { ...project, updatedAt: new Date().toISOString() }
  const unlinkTask = <T extends { taskId: string | null }>(item: T) => item.taskId === id ? { ...item, taskId: null } : item
  switch (list) {
    case 'tasks':
      updated.tasks = project.tasks.filter(item => item.id !== id)
        .map(task => ({ ...task, dependencies: task.dependencies.filter(dep => dep !== id) }))
      if (updated.currentTaskId === id) updated.currentTaskId = null
      updated.activities = updated.activities.map(unlinkTask)
      updated.validations = updated.validations.map(unlinkTask)
      updated.artifacts = updated.artifacts.map(unlinkTask)
      updated.feedback = updated.feedback.map(unlinkTask)
      updated.history = updated.history.map(unlinkTask)
      break
    case 'activities':
      updated.activities = project.activities.filter(item => item.id !== id)
      break
    case 'feedback':
      updated.feedback = project.feedback.filter(item => item.id !== id)
      updated.validations = project.validations.map(item => item.feedbackId === id ? { ...item, feedbackId: null } : item)
      break
    case 'validations': {
      const boundary = project.validations.length - currentIterationValidations(project).length
      updated.iterationValidationStart = boundary - Number(project.validations.findIndex(item => item.id === id) < boundary)
      updated.validations = project.validations.filter(item => item.id !== id)
      break
    }
    case 'artifacts':
      updated.artifacts = project.artifacts.filter(item => item.id !== id)
      updated.feedback = project.feedback.map(item => ({ ...item, artifactIds: item.artifactIds.filter(value => value !== id) }))
      updated.validations = project.validations.map(item => ({ ...item, artifactIds: item.artifactIds.filter(value => value !== id) }))
      break
  }
  if (list === 'feedback' || list === 'validations') {
    const removed = project[list].find(item => item.id === id)!
    const remaining = new Set([...updated.feedback, ...updated.validations].flatMap(item => item.artifactIds))
    updated.artifacts = updated.artifacts.filter(item => !removed.artifactIds.includes(item.id) || remaining.has(item.id))
  }
  return { ...updated, resumeSnapshot: createResumeSnapshot(updated) }
}
