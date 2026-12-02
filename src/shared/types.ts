export type StandardStageId =
  | 'problem-definition'
  | 'solution-comparison'
  | 'solution-confirmation'
  | 'task-breakdown'
  | 'implementation'
  | 'actual-use'
  | 'feedback'
  | 'modification'
  | 'validation'
  | 'delivery-or-iteration'

export type WorkflowStageId = StandardStageId | (string & {})
export type ProjectStatus = 'active' | 'paused' | 'completed'
export type StageStatus =
  | 'not-started'
  | 'in-progress'
  | 'awaiting-confirmation'
  | 'waiting-feedback'
  | 'blocked'
  | 'completed'
  | 'paused'
export type TaskStatus = 'not-started' | 'in-progress' | 'completed' | 'blocked' | 'paused'
export type ValidationResult = 'passed' | 'failed' | 'needs-iteration'

export interface WorkflowStage {
  id: WorkflowStageId
  title: string
  description: string
  order: number
  status: StageStatus
  custom: boolean
  confirmedAt: string | null
  confirmationNote: string | null
  completedAt: string | null
}

export interface TaskRecord {
  id: string
  title: string
  description: string
  stageId: WorkflowStageId
  completionCriteria: string
  status: TaskStatus
  dependencies: string[]
  createdAt: string
  updatedAt: string
  completedAt: string | null
  completionNote: string | null
}

export interface AiActivityRecord {
  id: string
  source: 'workbench' | 'external'
  tool: string
  skills: string[]
  stageId: WorkflowStageId
  taskId: string | null
  goal: string
  result: string
  files: string[]
  nextAction: string
  createdAt: string
}

export interface ArtifactRecord {
  id: string
  projectId: string
  name: string
  localPath: string
  originalPath: string | null
  mediaType: string
  stageId: WorkflowStageId | null
  taskId: string | null
  createdAt: string
}

export interface FeedbackRecord {
  id: string
  stageId: WorkflowStageId
  taskId: string | null
  summary: string
  reproductionSteps: string
  expectedResult: string
  artifactIds: string[]
  createdAt: string
}

export interface ValidationRecord {
  id: string
  stageId: WorkflowStageId
  taskId: string | null
  result: ValidationResult
  notes: string
  artifactIds: string[]
  createdAt: string
}

export type HistoryEventType =
  | 'project-imported'
  | 'stage-confirmed'
  | 'stage-advanced'
  | 'task-created'
  | 'task-activated'
  | 'task-completed'
  | 'project-paused'
  | 'project-resumed'
  | 'ai-activity-recorded'
  | 'artifact-added'
  | 'feedback-added'
  | 'validation-recorded'
  | 'record-corrected'

export interface HistoryEntry {
  id: string
  type: HistoryEventType
  summary: string
  createdAt: string
  stageId: WorkflowStageId | null
  taskId: string | null
  source: 'user' | 'ai' | 'system'
}

export interface ResumeSnapshot {
  currentStage: string
  currentTask: string | null
  recentCompletion: string | null
  nextAction: string
  waitingFor: string
  recentFeedback: string | null
  recentValidation: string | null
  recentAiTools: string[]
  updatedAt: string
}

export interface ProjectRecord {
  id: string
  name: string
  rootPath: string
  normalizedRootPath: string
  status: ProjectStatus
  currentStageId: WorkflowStageId
  currentTaskId: string | null
  createdAt: string
  updatedAt: string
  pauseReason: string | null
  stages: WorkflowStage[]
  tasks: TaskRecord[]
  activities: AiActivityRecord[]
  feedback: FeedbackRecord[]
  validations: ValidationRecord[]
  artifacts: ArtifactRecord[]
  history: HistoryEntry[]
  resumeSnapshot: ResumeSnapshot
}

export interface WorkbenchData {
  projects: ProjectRecord[]
}

export interface ProjectImportResult {
  project: ProjectRecord
  created: boolean
}

export interface WorkbenchBridge {
  listProjects: () => Promise<ProjectRecord[]>
  importProjectFolder: (rootPath: string) => Promise<ProjectImportResult>
  saveProject: (project: ProjectRecord) => Promise<ProjectRecord>
  pickProjectFolder: () => Promise<string | null>
  pickAttachment: () => Promise<string | null>
  copyAttachment: (
    sourcePath: string,
    projectId: string,
    stageId?: WorkflowStageId | null,
    taskId?: string | null,
  ) => Promise<ArtifactRecord>
}

export interface AddTaskInput {
  title: string
  stageId: WorkflowStageId
  description?: string
  completionCriteria: string
  dependencies?: string[]
}

export interface AiActivityInput {
  source?: 'workbench' | 'external'
  tool: string
  skills: string[]
  stageId: WorkflowStageId
  taskId?: string | null
  goal: string
  result: string
  files?: string[]
  nextAction?: string
}

export interface FeedbackInput {
  stageId: WorkflowStageId
  taskId?: string | null
  summary: string
  reproductionSteps: string
  expectedResult: string
  artifactIds?: string[]
}

export interface ValidationInput {
  stageId: WorkflowStageId
  taskId?: string | null
  result: ValidationResult
  notes: string
  artifactIds?: string[]
}
