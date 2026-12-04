import { useEffect, useState, type FormEvent } from 'react'
import type {
  ArtifactRecord,
  FeedbackRecord,
  ProjectRecord,
  ValidationInput,
  ValidationRecord,
  ValidationResult,
  WorkflowStageId,
} from '../../../shared/types'
import ImageDropZone from './ImageDropZone'
import { draftImages } from '../../../shared/draft-images'
import DeleteAction from './DeleteAction'
import './FeedbackValidationPanel.css'
import { currentIterationValidations } from '../../../shared/project-state'

type ValidationInputWithFeedback = ValidationInput & { feedbackId?: string | null }
type ValidationWithFeedback = ValidationRecord & { feedbackId?: string | null }
type ReadAttachment = (projectId: string, artifactId: string) => Promise<string>

interface ValidationPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onAdd: (input: ValidationInputWithFeedback) => void
  onDelete?: (id: string) => Promise<boolean>
  onDeleteImage?: (id: string) => Promise<boolean>
  onAttach: (stageId: WorkflowStageId, taskId: string | null, file?: File) => Promise<ArtifactRecord | null>
  readAttachment?: ReadAttachment
}

interface AttachmentPreviewState {
  urls: Record<string, string>
  failed: Record<string, boolean>
}

const resultLabels: Record<ValidationResult, string> = {
  passed: '通过',
  failed: '未通过',
  'needs-iteration': '需要继续迭代',
}

function getWindowAttachmentReader(): ReadAttachment | null {
  const bridge = (window as Window & { workbench?: { readAttachment?: ReadAttachment } }).workbench
  return bridge?.readAttachment ?? null
}

function useAttachmentPreviews(
  projectId: string,
  artifactIds: string[],
  readAttachment?: ReadAttachment,
): AttachmentPreviewState {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const uniqueArtifactIds = Array.from(new Set(artifactIds))
  const artifactKey = uniqueArtifactIds.join('|')

  useEffect(() => {
    let active = true
    const reader = readAttachment ?? getWindowAttachmentReader()
    setUrls({})
    setFailed({})

    if (!reader) {
      return () => {
        active = false
      }
    }

    uniqueArtifactIds.forEach((artifactId) => {
      void reader(projectId, artifactId)
        .then((url) => {
          if (active) {
            setUrls((current) => ({ ...current, [artifactId]: url }))
          }
        })
        .catch(() => {
          if (active) {
            setFailed((current) => ({ ...current, [artifactId]: true }))
          }
        })
    })

    return () => {
      active = false
    }
  }, [artifactKey, projectId, readAttachment])

  return { urls, failed }
}

function stageLabel(project: ProjectRecord, stageId: WorkflowStageId): string {
  return project.stages.find((stage) => stage.id === stageId)?.title ?? stageId
}

function feedbackLabel(project: ProjectRecord, feedbackId: string): string {
  const feedback = project.feedback.find((item) => item.id === feedbackId)
  return feedback ? `${feedback.summary} · ${stageLabel(project, feedback.stageId)}` : `反馈 ${feedbackId}`
}

function artifactName(project: ProjectRecord, artifactId: string): string {
  return project.artifacts.find((artifact) => artifact.id === artifactId)?.name ?? `附件 ${artifactId}`
}

function AttachmentPreviews({
  artifactIds,
  onRemove,
  project,
  previewState,
}: {
  onRemove?: (id: string) => Promise<boolean>
  artifactIds: string[]
  project: ProjectRecord
  previewState: AttachmentPreviewState
}) {
  if (artifactIds.length === 0) {
    return null
  }

  return (
    <div className="feedback-attachment-previews" aria-label="验证截图预览">
      {artifactIds.map((artifactId) => {
        const name = artifactName(project, artifactId)
        const url = previewState.urls[artifactId]
        return (
          <figure className="feedback-attachment-preview" key={artifactId}>
            {url ? <img src={url} alt={`验证截图：${name}`} /> : <div className="feedback-attachment-preview__placeholder">{previewState.failed[artifactId] ? '预览不可用' : '正在读取预览…'}</div>}
            <figcaption>{name} {onRemove && <DeleteAction label="移除图片" onDelete={() => onRemove(artifactId)} />}</figcaption>
          </figure>
        )
      })}
    </div>
  )
}

export default function ValidationPanel({
  project,
  stageId,
  onAdd,
  onAttach,
  onDelete,
  onDeleteImage,
  readAttachment,
}: ValidationPanelProps) {
  const [result, setResult] = useState<ValidationResult>('passed')
  const [notes, setNotes] = useState('')
  const [feedbackId, setFeedbackId] = useState<string | null>(null)
  const [lastFeedbackId, setLastFeedbackId] = useState<string | null>(null)
  const [attachments, setAttachments] = useState<ArtifactRecord[]>([])
  const [attaching, setAttaching] = useState(false)
  const validations = (project.validations ?? []).filter((item) => item.stageId === stageId) as ValidationWithFeedback[]
  const feedback = (project.feedback ?? []).slice().reverse() as FeedbackRecord[]
  const currentIds = new Set(currentIterationValidations(project).map(item => item.id))
  const taskId = project.tasks.find((task) => task.id === project.currentTaskId && task.stageId === stageId)?.id ?? null
  const validationArtifactIds = validations.flatMap((item) => item.artifactIds ?? [])
  const previewState = useAttachmentPreviews(
    project.id,
    [...attachments.map((artifact) => artifact.id), ...validationArtifactIds],
    readAttachment,
  )

  useEffect(() => {
    setResult('passed')
    setNotes('')
    setFeedbackId(null)
    setAttachments(draftImages(project, stageId, 'validation'))
  }, [project.id, stageId])

  async function handleAttach(file?: File) {
    const artifact = await onAttach(stageId, taskId, file)
    if (artifact) setAttachments(current => [...current, artifact])
  }

  async function removeDraftImage(id: string) {
    if (onDeleteImage && !await onDeleteImage(id)) return false
    setAttachments(current => current.filter(artifact => artifact.id !== id))
    return true
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!notes.trim()) {
      return
    }
    onAdd({
      stageId,
      taskId,
      result,
      notes,
      artifactIds: attachments.map((artifact) => artifact.id),
      feedbackId,
    })
    setLastFeedbackId(feedbackId)
    setNotes('')
    setFeedbackId(null)
    setAttachments([])
  }

  return (
    <section className="validation-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">VALIDATION / HUMAN CHECK</p>
          <h2>验证结果</h2>
        </div>
        <span className="panel-heading__meta">由你确认修改是否达到预期</span>
      </div>
      <form className="validation-form" onSubmit={handleSubmit}>
        <label>
          结果
          <select aria-label="验证结果" value={result} onChange={(event) => setResult(event.target.value as ValidationResult)}>
            {Object.entries(resultLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          关联反馈
          <select aria-label="关联反馈" value={feedbackId ?? ''} onChange={(event) => setFeedbackId(event.target.value || null)}>
            <option value="">不关联反馈</option>
            {feedback.map((item) => <option key={item.id} value={item.id}>{feedbackLabel(project, item.id)}</option>)}
          </select>
          {feedbackId && <small className="validation-feedback-selection">当前关联：{feedbackLabel(project, feedbackId)}</small>}
        </label>
        <label className="validation-form__notes">
          验证说明
          <textarea aria-label="验证说明" rows={3} placeholder="记录运行方式、结果和仍需处理的地方" required value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <ImageDropZone label="添加验证截图" onAttach={handleAttach} onBusy={setAttaching} />
        <AttachmentPreviews onRemove={removeDraftImage} artifactIds={attachments.map((artifact) => artifact.id)} project={{ ...project, artifacts: [...(project.artifacts ?? []), ...attachments] }} previewState={previewState} />
        <button className="button button--primary" type="submit" disabled={attaching}>保存验证</button>
      </form>
      <div className="record-list">
        {lastFeedbackId && (
          <p className="validation-feedback-selection">
            已保存关联反馈：<strong>{project.feedback.find((item) => item.id === lastFeedbackId)?.summary ?? lastFeedbackId}</strong>
          </p>
        )}
        {validations.length === 0 ? <p className="record-list__empty">还没有验证记录，完成修改后从这里留下结果。</p> : validations.map((item) => (
          <article className="record-item validation-record" key={item.id}>
            <div className="validation-record__heading">
              <strong className={`result-label result-label--${item.result}`}>{resultLabels[item.result]}</strong>
              {onDelete && <DeleteAction label="删除验证" onDelete={() => onDelete(item.id)} />}
              <small>{stageLabel(project, item.stageId)}{!currentIds.has(item.id) && ' · 以往迭代'}</small>
            </div>
            <span>{item.notes}</span>
            {item.feedbackId ? <small>关联反馈：{feedbackLabel(project, item.feedbackId)}</small> : <small>未关联反馈</small>}
            <AttachmentPreviews onRemove={onDeleteImage} artifactIds={item.artifactIds ?? []} project={project} previewState={previewState} />
          </article>
        ))}
      </div>
    </section>
  )
}
