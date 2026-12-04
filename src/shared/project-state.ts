import type {
  AddTaskInput,
  AiActivityInput,
  AiActivityRecord,
  ArtifactRecord,
  FeedbackInput,
  FeedbackRecord,
  HistoryEntry,
  ProjectRecord,
  ResumeSnapshot,
  TaskRecord,
  ValidationInput,
  ValidationRecord,
  WorkflowStageId,
} from './types'
import { createProjectRecord as createProject, getStage } from './workflow'

export { createProject }
export { createProject as createProjectRecord }

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function now(): string {
  return new Date().toISOString()
}

function addHistory(
  project: ProjectRecord,
  entry: Omit<HistoryEntry, 'id' | 'createdAt'>,
): ProjectRecord {
  const timestamp = now()
  return {
    ...project,
    updatedAt: timestamp,
    history: [
      ...project.history,
      {
        ...entry,
        id: createId('history'),
        createdAt: timestamp,
      },
    ],
  }
}

function withResumeSnapshot(project: ProjectRecord): ProjectRecord {
  return {
    ...project,
    resumeSnapshot: createResumeSnapshot(project),
  }
}

function updateProject(project: ProjectRecord, updater: (current: ProjectRecord) => ProjectRecord): ProjectRecord {
  return withResumeSnapshot(updater(project))
}

export function currentIterationValidations(project: ProjectRecord): ValidationRecord[] {
  if (project.iterationValidationStart !== undefined) return project.validations.slice(project.iterationValidationStart)
  // Both lists are append-only. Event order also distinguishes rounds started in the same millisecond.
  const events = project.history.map((entry) => entry.type)
  const boundary = events.lastIndexOf('iteration-started')
  if (boundary < 0) return project.validations
  const count = events.slice(boundary + 1).filter((type) => type === 'validation-recorded').length
  return project.validations.slice(project.validations.length - count)
}

function requireCurrentValidation(project: ProjectRecord, stageId: WorkflowStageId) {
  if (stageId !== 'validation') return
  const latest = currentIterationValidations(project).filter((record) => record.stageId === stageId).at(-1)
  if (latest?.result !== 'passed') throw new Error('请先记录本轮验证，并确保最近一次结果为通过。')
}

export function confirmStage(project: ProjectRecord, stageId: WorkflowStageId, note = ''): ProjectRecord {
  const stage = getStage(project, stageId)
  if (stageId !== project.currentStageId) {
    throw new Error('Only the current stage can be confirmed')
  }
  requireCurrentValidation(project, stageId)
  if (stage.confirmedAt) {
    return project
  }
  const timestamp = now()
  return updateProject(project, (current) =>
    addHistory(
      {
        ...current,
        stages: current.stages.map((candidate) =>
          candidate.id === stageId
            ? {
                ...candidate,
                status: 'completed',
                confirmedAt: timestamp,
                confirmationNote: note.trim() || null,
                completedAt: timestamp,
              }
            : candidate,
        ),
      },
      {
        type: 'stage-confirmed',
        summary: `确认阶段：${stage.title}`,
        stageId,
        taskId: null,
        source: 'user',
      },
    ),
  )
}

export function advanceStage(project: ProjectRecord, stageId: WorkflowStageId): ProjectRecord {
  const stage = getStage(project, stageId)
  if (stageId !== project.currentStageId) {
    throw new Error('Only the current stage can advance')
  }
  if (!stage.confirmedAt) {
    throw new Error('Stage requires explicit confirmation')
  }
  requireCurrentValidation(project, stageId)
  const orderedStages = [...project.stages].sort((a, b) => a.order - b.order)
  const currentIndex = orderedStages.findIndex((candidate) => candidate.id === stageId)
  const nextStage = orderedStages[currentIndex + 1]
  if (!nextStage) {
    return updateProject(project, (current) => ({ ...current, status: 'completed' }))
  }
  const timestamp = now()
  return updateProject(project, () =>
    addHistory(
      {
        ...project,
        currentStageId: nextStage.id,
        nextStep: undefined,
        currentTaskId: null,
        status: 'active',
        stages: project.stages.map((candidate) =>
          candidate.id === nextStage.id
            ? { ...candidate, status: 'in-progress' }
            : candidate,
        ),
      },
      {
        type: 'stage-advanced',
        summary: `进入阶段：${nextStage.title}`,
        stageId: nextStage.id,
        taskId: null,
        source: 'system',
      },
    ),
  )
}

export function addTask(project: ProjectRecord, input: AddTaskInput): ProjectRecord {
  getStage(project, input.stageId)
  const timestamp = now()
  const task: TaskRecord = {
    id: createId('task'),
    title: input.title.trim(),
    description: input.description?.trim() ?? '',
    stageId: input.stageId,
    completionCriteria: input.completionCriteria.trim(),
    status: 'not-started',
    dependencies: input.dependencies ?? [],
    createdAt: timestamp,
    updatedAt: timestamp,
    completedAt: null,
    completionNote: null,
  }
  return updateProject(project, () =>
    addHistory(
      { ...project, tasks: [...project.tasks, task] },
      {
        type: 'task-created',
        summary: `创建任务：${task.title}`,
        stageId: task.stageId,
        taskId: task.id,
        source: 'user',
      },
    ),
  )
}

export function activateTask(project: ProjectRecord, taskId: string): ProjectRecord {
  const task = project.tasks.find((candidate) => candidate.id === taskId)
  if (!task) {
    throw new Error(`Unknown task: ${taskId}`)
  }
  if (task.stageId !== project.currentStageId) {
    throw new Error('Task belongs to another stage')
  }
  const timestamp = now()
  return updateProject(project, () =>
    addHistory(
      {
        ...project,
        currentTaskId: taskId,
        tasks: project.tasks.map((candidate) =>
          candidate.id === taskId
            ? { ...candidate, status: 'in-progress', updatedAt: timestamp }
            : candidate.status === 'in-progress'
              ? { ...candidate, status: 'not-started', updatedAt: timestamp }
              : candidate,
        ),
      },
      {
        type: 'task-activated',
        summary: `开始任务：${task.title}`,
        stageId: task.stageId,
        taskId,
        source: 'user',
      },
    ),
  )
}

export function completeTask(project: ProjectRecord, taskId: string, note = ''): ProjectRecord {
  const task = project.tasks.find((candidate) => candidate.id === taskId)
  if (!task) {
    throw new Error(`Unknown task: ${taskId}`)
  }
  if (task.stageId !== project.currentStageId) {
    throw new Error('Task belongs to another stage')
  }
  if (project.currentTaskId !== taskId) {
    throw new Error('Only the current task can be completed')
  }
  const timestamp = now()
  return updateProject(project, () =>
    addHistory(
      {
        ...project,
        currentTaskId: project.currentTaskId === taskId ? null : project.currentTaskId,
        tasks: project.tasks.map((candidate) =>
          candidate.id === taskId
            ? {
                ...candidate,
                status: 'completed',
                completedAt: timestamp,
                completionNote: note.trim() || null,
                updatedAt: timestamp,
              }
            : candidate,
        ),
      },
      {
        type: 'task-completed',
        summary: `完成任务：${task.title}`,
        stageId: task.stageId,
        taskId,
        source: 'user',
      },
    ),
  )
}

export function pauseProject(project: ProjectRecord, reason: string): ProjectRecord {
  return updateProject(project, () =>
    addHistory(
      { ...project, status: 'paused', pauseReason: reason.trim() },
      {
        type: 'project-paused',
        summary: `项目暂停：${reason.trim()}`,
        stageId: project.currentStageId,
        taskId: project.currentTaskId,
        source: 'user',
      },
    ),
  )
}

export function resumeProject(project: ProjectRecord): ProjectRecord {
  return updateProject(project, () =>
    addHistory(
      { ...project, status: 'active', pauseReason: null },
      {
        type: 'project-resumed',
        summary: '项目恢复工作',
        stageId: project.currentStageId,
        taskId: project.currentTaskId,
        source: 'user',
      },
    ),
  )
}

export function recordAiActivity(project: ProjectRecord, input: AiActivityInput): ProjectRecord {
  const activity: AiActivityRecord = {
    id: createId('activity'),
    source: input.source ?? 'external',
    tool: input.tool.trim(),
    skills: input.skills.map((skill) => skill.trim()).filter(Boolean),
    stageId: input.stageId,
    taskId: input.taskId ?? null,
    goal: input.goal.trim(),
    result: input.result.trim(),
    files: input.files ?? [],
    nextAction: input.nextAction?.trim() ?? '',
    createdAt: now(),
  }
  return updateProject(project, () =>
    addHistory(
      { ...project, activities: [...project.activities, activity] },
      {
        type: 'ai-activity-recorded',
        summary: `记录 AI 工作：${activity.tool}`,
        stageId: activity.stageId,
        taskId: activity.taskId,
        source: 'ai',
      },
    ),
  )
}

export function addFeedback(project: ProjectRecord, input: FeedbackInput): ProjectRecord {
  const feedback: FeedbackRecord = {
    id: createId('feedback'),
    stageId: input.stageId,
    taskId: input.taskId ?? null,
    summary: input.summary.trim(),
    reproductionSteps: input.reproductionSteps.trim(),
    expectedResult: input.expectedResult.trim(),
    artifactIds: input.artifactIds ?? [],
    createdAt: now(),
  }
  return updateProject(project, () =>
    addHistory(
      { ...project, feedback: [...project.feedback, feedback] },
      {
        type: 'feedback-added',
        summary: `提交反馈：${feedback.summary}`,
        stageId: feedback.stageId,
        taskId: feedback.taskId,
        source: 'user',
      },
    ),
  )
}

export function updateFeedbackModification(
  project: ProjectRecord,
  feedbackId: string,
  modificationNote: string,
): ProjectRecord {
  const feedback = project.feedback.find((candidate) => candidate.id === feedbackId)
  if (!feedback) {
    throw new Error(`Unknown feedback: ${feedbackId}`)
  }
  const note = modificationNote.trim()
  return updateProject(project, () =>
    addHistory(
      {
        ...project,
        feedback: project.feedback.map((candidate) => candidate.id === feedbackId
          ? { ...candidate, modificationNote: note || undefined }
          : candidate),
      },
      {
        type: 'feedback-modified',
        summary: `记录反馈修改：${feedback.summary}`,
        stageId: feedback.stageId,
        taskId: feedback.taskId,
        source: 'user',
      },
    ),
  )
}

export function addValidation(project: ProjectRecord, input: ValidationInput): ProjectRecord {
  const validation: ValidationRecord = {
    id: createId('validation'),
    stageId: input.stageId,
    taskId: input.taskId ?? null,
    result: input.result,
    notes: input.notes.trim(),
    artifactIds: input.artifactIds ?? [],
    feedbackId: input.feedbackId ?? null,
    createdAt: now(),
  }
  return updateProject(project, () =>
    addHistory(
      { ...project, validations: [...project.validations, validation] },
      {
        type: 'validation-recorded',
        summary: `记录验证：${validation.result}`,
        stageId: validation.stageId,
        taskId: validation.taskId,
        source: 'user',
      },
    ),
  )
}

export function addArtifact(project: ProjectRecord, artifact: ArtifactRecord): ProjectRecord {
  return updateProject(project, () =>
    addHistory(
      { ...project, artifacts: [...project.artifacts, artifact] },
      {
        type: 'artifact-added',
        summary: `添加附件：${artifact.name}`,
        stageId: artifact.stageId,
        taskId: artifact.taskId,
        source: 'user',
      },
    ),
  )
}

export function correctHistoryEntry(
  project: ProjectRecord,
  entryId: string,
  correctedSummary: string,
): ProjectRecord {
  const entry = project.history.find((candidate) => candidate.id === entryId)
  if (!entry) {
    throw new Error(`Unknown history entry: ${entryId}`)
  }
  const summary = correctedSummary.trim()
  if (!summary) {
    throw new Error('Corrected summary cannot be empty')
  }
  return updateProject(project, () =>
    addHistory(
      {
        ...project,
        history: project.history.map((candidate) =>
          candidate.id === entryId ? { ...candidate, summary } : candidate,
        ),
      },
      {
        type: 'record-corrected',
        summary: `修正记录：${entry.summary} → ${summary}`,
        stageId: entry.stageId,
        taskId: entry.taskId,
        source: 'user',
      },
    ),
  )
}

export function createResumeSnapshot(project: ProjectRecord): ResumeSnapshot {
  const currentStage = project.stages.find((stage) => stage.id === project.currentStageId)
  const currentTask = project.tasks.find((task) => task.id === project.currentTaskId)
  const latestCompletion = [...project.history]
    .reverse()
    .find((entry) => ['project-delivered', 'task-completed', 'stage-advanced', 'project-imported'].includes(entry.type))
  const latestFeedback = project.feedback.at(-1)
  const validations = currentIterationValidations(project)
  const latestValidation = validations.at(-1)
  const latestCurrentValidation = validations.filter((validation) => validation.stageId === project.currentStageId).at(-1)
  const recentAiTools = [...new Set(project.activities.slice(-5).reverse().map((activity) => activity.tool))]
  let nextAction = project.nextStep?.trim() || currentTask?.title || currentStage?.description || '选择一个下一步动作'
  let waitingFor = '用户'
  if (project.status === 'completed') {
    nextAction = '查看交付记录或开始新一轮迭代'
    waitingFor = '无'
  } else if (project.status === 'paused') {
    nextAction = project.nextStep || project.pauseReason || '恢复项目并继续工作'
    waitingFor = '用户'
  } else if (currentStage?.confirmedAt) {
    nextAction = currentStage.order === Math.max(...project.stages.map(stage => stage.order)) ? '完成项目交付' : '推进到下一阶段'
    waitingFor = '工作台'
  } else if (currentStage?.id === 'validation' && latestCurrentValidation) {
    nextAction = latestCurrentValidation.result === 'passed'
      ? '确认验证结果并推进'
      : '根据验证结果继续修改'
    waitingFor = latestCurrentValidation.result === 'passed' ? '用户' : '用户或 AI'
  } else if (currentTask) {
    nextAction = project.nextStep || currentTask.completionCriteria
    waitingFor = '用户或 AI'
  }
  return {
    currentStage: currentStage?.title ?? '未选择阶段',
    currentTask: currentTask?.title ?? null,
    recentCompletion: latestCompletion?.summary ?? null,
    nextAction,
    waitingFor,
    recentFeedback: latestFeedback?.summary ?? null,
    recentValidation: latestValidation ? `${latestValidation.result}：${latestValidation.notes}` : null,
    recentAiTools,
    updatedAt: project.updatedAt,
  }
}
