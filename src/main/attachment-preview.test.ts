import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createProjectRecord } from '../shared/workflow'
import type { ArtifactRecord } from '../shared/types'
import { readAttachment } from './attachment-preview'

describe('readAttachment', () => {
  it('reads a copied image from the managed project attachment directory', async () => {
    const attachmentRoot = await mkdtemp(join(tmpdir(), 'workbench-attachments-'))
    const project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    const projectAttachmentDirectory = join(attachmentRoot, project.id)
    const artifactPath = join(projectAttachmentDirectory, 'artifact-1.png')
    const artifact: ArtifactRecord = {
      id: 'artifact-1',
      projectId: project.id,
      name: 'feedback.png',
      localPath: artifactPath,
      originalPath: 'C:\\screenshots\\feedback.png',
      mediaType: 'image/png',
      stageId: 'actual-use',
      taskId: null,
      createdAt: new Date().toISOString(),
    }

    try {
      await mkdir(projectAttachmentDirectory, { recursive: true })
      await writeFile(artifactPath, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      const result = await readAttachment({ ...project, artifacts: [artifact] }, artifact.id, attachmentRoot)

      expect(result).toBe('data:image/png;base64,iVBORw0KGgo=')
    } finally {
      await rm(attachmentRoot, { recursive: true, force: true })
    }
  })

  it('rejects an artifact whose stored path escapes the managed directory', async () => {
    const attachmentRoot = await mkdtemp(join(tmpdir(), 'workbench-attachments-'))
    const project = createProjectRecord('p-1', 'Demo', 'C:\\Projects\\Demo')
    const outsidePath = join(attachmentRoot, 'outside.png')
    const artifact: ArtifactRecord = {
      id: 'artifact-1',
      projectId: project.id,
      name: 'outside.png',
      localPath: outsidePath,
      originalPath: outsidePath,
      mediaType: 'image/png',
      stageId: 'actual-use',
      taskId: null,
      createdAt: new Date().toISOString(),
    }

    try {
      await writeFile(outsidePath, Buffer.from([137, 80, 78, 71]))
      await expect(readAttachment({ ...project, artifacts: [artifact] }, artifact.id, attachmentRoot))
        .rejects.toThrow('managed project attachment')
    } finally {
      await rm(attachmentRoot, { recursive: true, force: true })
    }
  })
})
