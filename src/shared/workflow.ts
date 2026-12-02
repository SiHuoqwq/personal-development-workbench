import type {
  ProjectRecord,
  StandardStageId,
  WorkflowStage,
  WorkflowStageId,
} from './types'

const STANDARD_STAGES: ReadonlyArray<{
  id: StandardStageId
  title: string
  description: string
}> = [
  { id: 'problem-definition', title: '问题定义', description: '明确要解决的问题、使用场景和成功标准。' },
  { id: 'solution-comparison', title: '方案比较', description: '整理候选方案、约束、优缺点和适用条件。' },
  { id: 'solution-confirmation', title: '方案确认', description: '由用户确认目标、范围和选定方案。' },
  { id: 'task-breakdown', title: '任务拆解', description: '把已确认的方案拆成可执行任务和验证条件。' },
  { id: 'implementation', title: '实现', description: '由 AI 和开发工具完成代码、配置和相关产出物。' },
  { id: 'actual-use', title: '实际使用', description: '由用户运行和体验当前版本。' },
  { id: 'feedback', title: '反馈', description: '记录截图、复现步骤、期望结果和使用感受。' },
  { id: 'modification', title: '修改', description: '根据反馈调整实现并记录修改内容。' },
  { id: 'validation', title: '验证', description: '由用户确认修改结果是否达到预期。' },
  { id: 'delivery-or-iteration', title: '交付或继续迭代', description: '完成阶段性交付、进入下一轮或暂停项目。' },
]

export function getWorkflowStageIds(): StandardStageId[] {
  return STANDARD_STAGES.map((stage) => stage.id)
}

export function createWorkflowStages(): WorkflowStage[] {
  return STANDARD_STAGES.map((stage, index) => ({
    ...stage,
    order: index,
    status: index === 0 ? 'in-progress' : 'not-started',
    custom: false,
    confirmedAt: null,
    confirmationNote: null,
    completedAt: null,
  }))
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function normalizePath(rootPath: string): string {
  return rootPath.trim().replace(/[\\/]+$/, '').toLowerCase()
}

export function createProjectRecord(id: string, name: string, rootPath: string): ProjectRecord {
  const now = new Date().toISOString()
  const stages = createWorkflowStages()
  const project: ProjectRecord = {
    id,
    name,
    rootPath,
    normalizedRootPath: normalizePath(rootPath),
    status: 'active',
    currentStageId: stages[0].id,
    currentTaskId: null,
    createdAt: now,
    updatedAt: now,
    pauseReason: null,
    stages,
    tasks: [],
    activities: [],
    feedback: [],
    validations: [],
    artifacts: [],
    history: [
      {
        id: createId('history'),
        type: 'project-imported',
        summary: `导入项目 ${name}`,
        createdAt: now,
        stageId: stages[0].id,
        taskId: null,
        source: 'system',
      },
    ],
    resumeSnapshot: {
      currentStage: stages[0].title,
      currentTask: null,
      recentCompletion: `已导入项目 ${name}`,
      nextAction: '定义要解决的问题和成功标准',
      waitingFor: '用户',
      recentFeedback: null,
      recentValidation: null,
      recentAiTools: [],
      updatedAt: now,
    },
  }
  return project
}

export function getStage(project: ProjectRecord, stageId: WorkflowStageId): WorkflowStage {
  const stage = project.stages.find((candidate) => candidate.id === stageId)
  if (!stage) {
    throw new Error(`Unknown workflow stage: ${stageId}`)
  }
  return stage
}

export function normalizeProjectPath(rootPath: string): string {
  return normalizePath(rootPath)
}

export function createCustomStage(title: string, description: string, order: number): WorkflowStage {
  return {
    id: `custom-${createId('stage')}`,
    title,
    description,
    order,
    status: 'not-started',
    custom: true,
    confirmedAt: null,
    confirmationNote: null,
    completedAt: null,
  }
}
