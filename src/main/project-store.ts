import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { discardManagedImage } from './attachment-store'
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

  async deleteProject(id: string): Promise<void> {
    await this.withLock(async () => {
      const data = await this.load()
      const project = data.projects.find(item => item.id === id)
      if (!project) return
      await this.saveUnlocked({ ...data, projects: data.projects.filter(item => item.id !== id) })
      await this.discardImages(project, [])
    })
  }

  private async discardImages(previous: ProjectRecord, remaining: ProjectRecord['artifacts']) {
    const kept = new Set(remaining.map(image => image.id))
    for (const image of previous.artifacts.filter(image => !kept.has(image.id))) {
      await discardManagedImage(join(dirname(this.filePath), 'attachments'), previous.id, image)
        .catch(error => console.warn('清理工作台附件副本失败', error))
    }
  }

  async upsertProject(project: ProjectRecord, existingOnly = false): Promise<ProjectRecord> {
    return this.withLock(async () => {
      const data = await this.load()
      const existingPathIndex = data.projects.findIndex(
        (candidate) => candidate.normalizedRootPath === project.normalizedRootPath,
      )
      const existingIdIndex = data.projects.findIndex((candidate) => candidate.id === project.id)
      if (existingOnly && existingIdIndex < 0) throw new Error('项目已从工作台删除')
      if (existingPathIndex >= 0 && data.projects[existingPathIndex].id !== project.id) {
        return data.projects[existingPathIndex]
      }
      const projectIndex = existingIdIndex >= 0 ? existingIdIndex : existingPathIndex
      const previous = data.projects[projectIndex]
      if (projectIndex === -1) {
        data.projects.push(project)
      } else {
        data.projects[projectIndex] = project
      }
      await this.saveUnlocked(data)
      if (previous) await this.discardImages(previous, project.artifacts)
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
