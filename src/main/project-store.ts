import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { ProjectRecord, WorkbenchData } from '../shared/types'

export class ProjectStore {
  private static readonly locks = new Map<string, Promise<void>>()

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
    await this.withLock(() => this.saveUnlocked(data))
  }

  async upsertProject(project: ProjectRecord): Promise<ProjectRecord> {
    return this.withLock(async () => {
      const data = await this.load()
      const existingPathIndex = data.projects.findIndex(
        (candidate) => candidate.normalizedRootPath === project.normalizedRootPath,
      )
      const existingIdIndex = data.projects.findIndex((candidate) => candidate.id === project.id)
      if (existingPathIndex >= 0 && data.projects[existingPathIndex].id !== project.id) {
        return data.projects[existingPathIndex]
      }
      const projectIndex = existingIdIndex >= 0 ? existingIdIndex : existingPathIndex
      if (projectIndex === -1) {
        data.projects.push(project)
      } else {
        data.projects[projectIndex] = project
      }
      await this.saveUnlocked(data)
      return project
    })
  }

  private async saveUnlocked(data: WorkbenchData): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true })
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now().toString(36)}.tmp`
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

  private async withLock<T>(operation: () => Promise<T>): Promise<T> {
    const previous = ProjectStore.locks.get(this.filePath) ?? Promise.resolve()
    let release!: () => void
    const current = new Promise<void>((resolve) => {
      release = resolve
    })
    ProjectStore.locks.set(this.filePath, current)
    await previous
    try {
      return await operation()
    } finally {
      release()
      if (ProjectStore.locks.get(this.filePath) === current) {
        ProjectStore.locks.delete(this.filePath)
      }
    }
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
