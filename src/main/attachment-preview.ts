import { readFile, realpath, stat } from 'node:fs/promises'
import { extname, relative, resolve, sep } from 'node:path'
import type { ProjectRecord } from '../shared/types'

const imageTypes: Record<string, string> = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}

function isWithin(parentPath: string, childPath: string): boolean {
  const pathFromParent = relative(parentPath, childPath)
  return pathFromParent === '' || (pathFromParent !== '..' && !pathFromParent.startsWith(`..${sep}`) && !pathFromParent.startsWith(sep))
}

export async function readAttachment(
  project: ProjectRecord,
  artifactId: string,
  attachmentRoot: string,
): Promise<string> {
  const artifact = project.artifacts.find((candidate) => candidate.id === artifactId)
  if (!artifact || artifact.projectId !== project.id) {
    throw new Error('Attachment does not belong to this project')
  }

  const managedRoot = await realpath(resolve(attachmentRoot))
  const expectedProjectDirectory = resolve(managedRoot, project.id)
  if (!isWithin(managedRoot, expectedProjectDirectory)) {
    throw new Error('Attachment is outside the managed project attachment directory')
  }

  let managedProjectDirectory: string
  try {
    managedProjectDirectory = await realpath(expectedProjectDirectory)
  } catch {
    throw new Error('Attachment is outside the managed project attachment directory')
  }
  if (!isWithin(managedRoot, managedProjectDirectory)) {
    throw new Error('Attachment is outside the managed project attachment directory')
  }

  const actualPath = await realpath(resolve(artifact.localPath))
  if (!isWithin(managedProjectDirectory, actualPath)) {
    throw new Error('Attachment is outside the managed project attachment directory')
  }

  const fileStats = await stat(actualPath)
  if (!fileStats.isFile()) {
    throw new Error('Attachment must be a file')
  }

  const mediaType = imageTypes[extname(actualPath).toLowerCase()]
  if (!mediaType) {
    throw new Error('Attachment is not a supported image')
  }

  const contents = await readFile(actualPath)
  return `data:${mediaType};base64,${contents.toString('base64')}`
}
