import type { ProjectRecord } from './types'

export function draftImages(project: ProjectRecord, stageId: string, kind: 'feedback' | 'validation') {
  const linked = new Set([...project.feedback, ...project.validations].flatMap(item => item.artifactIds))
  return project.artifacts.filter(image => image.stageId === stageId && (image.draftFor ?? 'feedback') === kind && !linked.has(image.id))
}
