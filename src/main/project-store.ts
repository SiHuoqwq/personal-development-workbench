import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { ProjectRecord, WorkbenchData } from '../shared/types'

export class ProjectStore {
  constructor(private readonly filePath: string) {}

  async load(): Promise<WorkbenchData> {
    try {
      const contents = await readFile(this.filePath, 'utf8')
      return JSON.parse(contents) as WorkbenchData
    } catch (error) {
      if (isFileMissing(error)) {
        return { projects: [] }
      }
      throw error
    }
  }

  async save(data: WorkbenchData): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`
    await writeFile(temporaryPath, JSON.stringify(data, null, 2), 'utf8')
    try {
      await rename(temporaryPath, this.filePath)
    } catch (error) {
      if (!isWindowsRenameConflict(error)) {
        throw error
      }
      await rm(this.filePath, { force: true })
      await rename(temporaryPath, this.filePath)
    }
  }

  async upsertProject(project: ProjectRecord): Promise<void> {
    const data = await this.load()
    const projectIndex = data.projects.findIndex(
      (candidate) => candidate.id === project.id || candidate.normalizedRootPath === project.normalizedRootPath,
    )
    if (projectIndex === -1) {
      data.projects.push(project)
    } else {
      data.projects[projectIndex] = project
    }
    await this.save(data)
  }
}

function isFileMissing(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
}

function isWindowsRenameConflict(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error.code === 'EEXIST' || error.code === 'EPERM'),
  )
}
