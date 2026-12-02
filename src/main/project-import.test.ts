import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { copyAttachment } from './attachment-store'
import { importProjectFolder } from './project-import'

describe('project import', () => {
  it('creates a project and returns the same identity for a duplicate folder import', async () => {
    const root = await mkdtemp(join(tmpdir(), 'workbench-project-'))

    try {
      const first = await importProjectFolder(root, { projects: [] })
      const second = await importProjectFolder(`${root}\\`, { projects: [first.project] })

      expect(first.created).toBe(true)
      expect(first.project.name).toBe(basename(root))
      expect(first.project.normalizedRootPath).toBe((await realpath(root)).toLowerCase())
      expect(second.created).toBe(false)
      expect(second.project.id).toBe(first.project.id)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a path that is not an existing directory', async () => {
    await expect(importProjectFolder(join(tmpdir(), 'missing-workbench-project'), { projects: [] }))
      .rejects.toThrow('Project folder does not exist')
  })

  it('copies an attachment into app-managed storage with metadata', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'workbench-attachment-'))
    const attachmentRoot = join(directory, 'attachments')
    const sourcePath = join(directory, 'feedback.png')
    await writeFile(sourcePath, 'image data')

    try {
      const artifact = await copyAttachment(sourcePath, 'project-1', attachmentRoot)

      expect(artifact.projectId).toBe('project-1')
      expect(artifact.name).toBe('feedback.png')
      expect(artifact.mediaType).toBe('image/png')
      expect(artifact.localPath.startsWith(attachmentRoot)).toBe(true)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
