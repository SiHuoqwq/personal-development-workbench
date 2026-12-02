import { copyFile, mkdir, stat } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import type { ArtifactRecord, WorkflowStageId } from '../shared/types'

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function mediaTypeFor(extension: string): string {
  const mediaTypes: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  }
  return mediaTypes[extension.toLowerCase()] ?? 'application/octet-stream'
}

export async function copyAttachment(
  sourcePath: string,
  projectId: string,
  attachmentRoot: string,
  stageId: WorkflowStageId | null = null,
  taskId: string | null = null,
): Promise<ArtifactRecord> {
  const sourceStats = await stat(sourcePath)
  if (!sourceStats.isFile()) {
    throw new Error('Attachment source must be a file')
  }

  const artifactId = createId('artifact')
  const projectAttachmentDirectory = join(attachmentRoot, projectId)
  const fileName = `${artifactId}${extname(sourcePath).toLowerCase()}`
  const localPath = join(projectAttachmentDirectory, fileName)
  await mkdir(projectAttachmentDirectory, { recursive: true })
  await copyFile(sourcePath, localPath)

  return {
    id: artifactId,
    projectId,
    name: basename(sourcePath),
    localPath,
    originalPath: sourcePath,
    mediaType: mediaTypeFor(extname(sourcePath)),
    stageId,
    taskId,
    createdAt: new Date().toISOString(),
  }
}
