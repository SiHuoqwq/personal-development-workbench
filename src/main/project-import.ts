import { realpath, stat } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import type { ProjectImportResult, WorkbenchData, WorkflowStageId } from '../shared/types'
import { createProjectRecord, normalizeProjectPath } from '../shared/workflow'

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export async function importProjectFolder(
  rootPath: string,
  existing: WorkbenchData,
  startingStageId?: WorkflowStageId,
): Promise<ProjectImportResult> {
  const resolvedPath = resolve(rootPath)
  let folderStats
  try {
    folderStats = await stat(resolvedPath)
  } catch {
    throw new Error('Project folder does not exist')
  }
  if (!folderStats.isDirectory()) {
    throw new Error('Project path must be a directory')
  }

  const canonicalPath = await realpath(resolvedPath)

  const normalizedRootPath = normalizeProjectPath(canonicalPath)
  const existingProject = existing.projects.find(
    (project) => project.normalizedRootPath === normalizedRootPath,
  )
  if (existingProject) {
    return { project: existingProject, created: false }
  }

  const project = createProjectRecord(createId('project'), basename(canonicalPath), canonicalPath)
  if (!startingStageId) {
    return { project, created: true }
  }

  const startingStage = project.stages.find((stage) => stage.id === startingStageId)
  if (!startingStage) {
    throw new Error(`Unknown workflow stage: ${startingStageId}`)
  }
  const timestamp = new Date().toISOString()
  const startingOrder = startingStage.order
  const baselineHistory = project.stages
    .filter((stage) => stage.order < startingOrder)
    .map((stage) => ({
      id: createId('history'),
      type: 'stage-baseline-recorded' as never,
      summary: `导入时记录起始基线：${stage.title}`,
      createdAt: timestamp,
      stageId: stage.id,
      taskId: null,
      source: 'system' as const,
    }))
  const baselineProject: ProjectImportResult['project'] = {
    ...project,
    currentStageId: startingStage.id,
    stages: project.stages.map((stage) => stage.order < startingOrder
      ? { ...stage, status: 'completed', completedAt: timestamp }
      : stage.id === startingStage.id
        ? { ...stage, status: 'in-progress' }
        : stage),
    history: [...project.history, ...baselineHistory],
    resumeSnapshot: {
      ...project.resumeSnapshot,
      currentStage: startingStage.title,
      recentCompletion: `已导入项目 ${project.name}`,
      nextAction: startingStage.description,
      updatedAt: timestamp,
    },
  }
  return { project: baselineProject, created: true }
}
