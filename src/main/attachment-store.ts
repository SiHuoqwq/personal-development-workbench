import { copyFile, mkdir, realpath, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve } from 'node:path'
import type { ArtifactRecord, WorkflowStageId } from '../shared/types'

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

async function managedDirectory(root: string, projectId: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) throw new Error('项目标识无效')
  await mkdir(root, { recursive: true })
  const expected = join(await realpath(root), projectId)
  await mkdir(expected, { recursive: true })
  if (await realpath(expected) !== expected) throw new Error('附件目录无效')
  return join(root, projectId)
}

export async function storeImage(root: string, projectId: string, stageId: string, taskId: string | null, name: string, type: string, bytes: Uint8Array): Promise<ArtifactRecord> {
  const extensions: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' }
  const extension = extensions[type]
  if (!extension || !(bytes instanceof Uint8Array) || !bytes.length) throw new Error('请选择 PNG、JPEG、WebP 或 GIF 图片')
  const id = createId('artifact')
  const localPath = join(await managedDirectory(root, projectId), id + extension)
  await writeFile(localPath, bytes, { flag: 'wx' })
  return { id, projectId, stageId, taskId, name: basename(name) || '截图' + extension, localPath, originalPath: null, mediaType: type, createdAt: new Date().toISOString() }
}

export async function discardManagedImage(root: string, projectId: string, image: ArtifactRecord) {
  if (image.projectId !== projectId || !/^artifact-[\w-]+$/.test(image.id)) return
  const directory = await managedDirectory(root, projectId)
  if (dirname(resolve(image.localPath)) !== directory || basename(image.localPath, extname(image.localPath)) !== image.id) return
  await unlink(image.localPath).catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error })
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
  const projectAttachmentDirectory = await managedDirectory(attachmentRoot, projectId)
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
