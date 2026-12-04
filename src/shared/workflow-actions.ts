import type { HistoryEntry, ProjectRecord, WorkflowStageId } from './types'
import { createCustomStage } from './workflow'
import { createResumeSnapshot } from './project-state'

export interface AddCustomStageInput {
  title: string
  description: string
  afterStageId?: WorkflowStageId
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function now(): string {
  return new Date().toISOString()
}

function appendHistory(
  project: ProjectRecord,
  entry: Omit<HistoryEntry, 'id' | 'createdAt' | 'type'> & { type: string },
): ProjectRecord {
  const timestamp = now()
  const nextProject: ProjectRecord = {
    ...project,
    updatedAt: timestamp,
    history: [
      ...project.history,
      {
        ...entry,
        type: entry.type as HistoryEntry['type'],
        id: createId('history'),
        createdAt: timestamp,
      },
    ],
  }
  return {
    ...nextProject,
    resumeSnapshot: createResumeSnapshot(nextProject),
  }
}

export function addCustomStage(project: ProjectRecord, input: AddCustomStageInput): ProjectRecord {
  const title = input.title.trim()
  const description = input.description.trim()
  if (!title) {
    throw new Error('Custom stage title cannot be empty')
  }
  if (!description) {
    throw new Error('Custom stage description cannot be empty')
  }

  const orderedStages = [...project.stages].sort((left, right) => left.order - right.order)
  const afterIndex = input.afterStageId
    ? orderedStages.findIndex((stage) => stage.id === input.afterStageId)
    : orderedStages.length - 1
  if (afterIndex < 0) {
    throw new Error(`Unknown workflow stage: ${input.afterStageId}`)
  }

  const customStage = createCustomStage(title, description, afterIndex + 1)
  const stages = [
    ...orderedStages.slice(0, afterIndex + 1),
    customStage,
    ...orderedStages.slice(afterIndex + 1),
  ].map((stage, index) => ({ ...stage, order: index }))

  return appendHistory(
    { ...project, stages },
    {
      type: 'custom-stage-added',
      summary: `添加自定义阶段：${customStage.title}`,
      stageId: customStage.id,
      taskId: null,
      source: 'user',
    },
  )
}

export function completeDelivery(project: ProjectRecord): ProjectRecord {
  const finalStage = [...project.stages].sort((left, right) => right.order - left.order)[0]
  if (!finalStage || project.currentStageId !== finalStage.id) {
    throw new Error('Only the final stage can complete delivery')
  }
  if (!finalStage.confirmedAt) {
    throw new Error('Delivery requires explicit confirmation')
  }
  if (project.status === 'completed') {
    return project
  }

  const timestamp = now()
  return appendHistory(
    {
      ...project,
      status: 'completed',
      nextStep: undefined,
      currentTaskId: null,
      pauseReason: null,
      stages: project.stages.map((stage) => stage.id === finalStage.id
        ? { ...stage, status: 'completed', completedAt: stage.completedAt ?? timestamp }
        : stage),
    },
    {
      type: 'project-delivered',
      summary: '完成项目交付',
      stageId: finalStage.id,
      taskId: null,
      source: 'user',
    },
  )
}

export function startNewIteration(project: ProjectRecord): ProjectRecord {
  if (project.status !== 'completed') {
    throw new Error('Only completed projects can start a new iteration')
  }
  const firstStage = [...project.stages].sort((left, right) => left.order - right.order)[0]
  if (!firstStage) {
    throw new Error('Project has no workflow stages')
  }

  return appendHistory(
    {
      ...project,
      status: 'active',
      nextStep: undefined,
      currentStageId: firstStage.id,
      iterationValidationStart: project.validations.length,
      currentTaskId: null,
      pauseReason: null,
      stages: project.stages.map((stage) => ({
        ...stage,
        status: stage.id === firstStage.id ? 'in-progress' : 'not-started',
        confirmedAt: null,
        confirmationNote: null,
        completedAt: null,
      })),
    },
    {
      type: 'iteration-started',
      summary: '开始新一轮迭代',
      stageId: firstStage.id,
      taskId: null,
      source: 'user',
    },
  )
}
