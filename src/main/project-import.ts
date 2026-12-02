import { realpath, stat } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import type { ProjectImportResult, WorkbenchData } from '../shared/types'
import { createProjectRecord, normalizeProjectPath } from '../shared/workflow'

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export async function importProjectFolder(
  rootPath: string,
  existing: WorkbenchData,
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
  return { project, created: true }
}
