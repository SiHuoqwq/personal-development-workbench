import { useEffect, useState, type FormEvent } from 'react'
import type {
  ArtifactRecord,
  FeedbackInput,
  FeedbackRecord,
  ProjectRecord,
  ValidationRecord,
  WorkflowStageId,
} from '../../../shared/types'
import ImageDropZone from './ImageDropZone'
import { draftImages } from '../../../shared/draft-images'
import DeleteAction from './DeleteAction'
import './FeedbackValidationPanel.css'

type FeedbackWithModification = FeedbackRecord & { modificationNote?: string }
type ValidationWithFeedback = ValidationRecord & { feedbackId?: string | null }
type ReadAttachment = (projectId: string, artifactId: string) => Promise<string>

interface FeedbackPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onAdd: (input: FeedbackInput) => void
  onDelete?: (id: string) => Promise<boolean>
  onDeleteImage?: (id: string) => Promise<boolean>
  onAttach: (stageId: WorkflowStageId, taskId: string | null, file?: File) => Promise<ArtifactRecord | null>
  readAttachment?: ReadAttachment
  onSaveModification?: (feedbackId: string, note: string) => Promise<boolean>
}

interface AttachmentPreviewState {
  urls: Record<string, string>
  failed: Record<string, boolean>
}

const resultLabels = {
  passed: '通过',
  failed: '未通过',
  'needs-iteration': '需要继续迭代',
} as const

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

function artifactName(project: ProjectRecord, artifactId: string): string {
  return project.artifacts.find((artifact) => artifact.id === artifactId)?.name ?? `附件 ${artifactId}`
}

function AttachmentPreviews({
  artifactIds,
  onRemove,
  project,
  previewState,
  label,
}: {
  onRemove?: (id: string) => Promise<boolean>
  artifactIds: string[]
  project: ProjectRecord
  previewState: AttachmentPreviewState
  label: string
}) {
  if (artifactIds.length === 0) {
    return null
  }

  return (
    <div className="feedback-attachment-previews" aria-label={label}>
      {artifactIds.map((artifactId) => {
        const name = artifactName(project, artifactId)
        const url = previewState.urls[artifactId]
        return (
          <figure className="feedback-attachment-preview" key={artifactId}>
            {url ? <img src={url} alt={`${label}：${name}`} /> : <div className="feedback-attachment-preview__placeholder">{previewState.failed[artifactId] ? '预览不可用' : '正在读取预览…'}</div>}
            <figcaption>{name} {onRemove && <DeleteAction label="移除图片" onDelete={() => onRemove(artifactId)} />}</figcaption>
          </figure>
        )
      })}
    </div>
  )
}

export default function FeedbackPanel({
  project,
  stageId,
  onAdd,
  onAttach,
  onDelete,
  onDeleteImage,
  readAttachment,
  onSaveModification,
}: FeedbackPanelProps) {
  const [summary, setSummary] = useState('')
  const [reproductionSteps, setReproductionSteps] = useState('')
  const [expectedResult, setExpectedResult] = useState('')
  const [attachments, setAttachments] = useState<ArtifactRecord[]>([])
  const [attaching, setAttaching] = useState(false)
  const [modificationNotes, setModificationNotes] = useState<Record<string, string>>({})
  const [savingModification, setSavingModification] = useState<Record<string, boolean>>({})
  const [modificationStatus, setModificationStatus] = useState<Record<string, 'saved' | 'failed'>>({})
  const feedback = (project.feedback ?? []).filter((item) => item.stageId === stageId).slice().reverse() as FeedbackWithModification[]
  const validations = (project.validations ?? []) as ValidationWithFeedback[]
  const taskId = project.tasks.find((task) => task.id === project.currentTaskId && task.stageId === stageId)?.id ?? null
  const feedbackArtifactIds = feedback.flatMap((item) => item.artifactIds ?? [])
  const previewState = useAttachmentPreviews(
    project.id,
    [...attachments.map((artifact) => artifact.id), ...feedbackArtifactIds],
    readAttachment,
  )

  useEffect(() => {
    setSummary('')
    setReproductionSteps('')
    setExpectedResult('')
    setAttachments(draftImages(project, stageId, 'feedback'))
    setModificationStatus({})
  }, [project.id, stageId])

  useEffect(() => {
    const nextNotes: Record<string, string> = {}
    feedback.forEach((item) => {
      nextNotes[item.id] = item.modificationNote ?? ''
    })
    setModificationNotes(nextNotes)
  }, [project.id, stageId, feedback.map((item) => `${item.id}:${item.modificationNote ?? ''}`).join('|')])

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
    if (!summary.trim() || !reproductionSteps.trim() || !expectedResult.trim()) {
      return
    }
    onAdd({
      stageId,
      taskId,
      summary,
      reproductionSteps,
      expectedResult,
      artifactIds: attachments.map((artifact) => artifact.id),
    })
    setSummary('')
    setReproductionSteps('')
    setExpectedResult('')
    setAttachments([])
  }

  async function handleSaveModification(feedbackId: string) {
    if (!onSaveModification) {
      return
    }
    setSavingModification((current) => ({ ...current, [feedbackId]: true }))
    setModificationStatus((current) => {
      const next = { ...current }
      delete next[feedbackId]
      return next
    })
    try {
      const saved = await onSaveModification(feedbackId, modificationNotes[feedbackId]?.trim() ?? '')
      setModificationStatus((current) => ({ ...current, [feedbackId]: saved ? 'saved' : 'failed' }))
    } catch {
      setModificationStatus((current) => ({ ...current, [feedbackId]: 'failed' }))
    } finally {
      setSavingModification((current) => ({ ...current, [feedbackId]: false }))
    }
  }

  return (
    <section className="feedback-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">ACTUAL USE / FEEDBACK</p>
          <h2>实际使用反馈</h2>
        </div>
        <span className="panel-heading__meta">截图和复现步骤</span>
      </div>
      <form className="feedback-form" onSubmit={handleSubmit}>
        <label>
          反馈摘要
          <input aria-label="反馈摘要" placeholder="哪里不顺手" required value={summary} onChange={(event) => setSummary(event.target.value)} />
        </label>
        <label>
          复现步骤
          <textarea aria-label="复现步骤" rows={2} placeholder="从打开项目到看到问题" required value={reproductionSteps} onChange={(event) => setReproductionSteps(event.target.value)} />
        </label>
        <label>
          期望结果
          <textarea aria-label="期望结果" rows={2} placeholder="你希望工作台如何工作" required value={expectedResult} onChange={(event) => setExpectedResult(event.target.value)} />
        </label>
        <ImageDropZone label="添加截图" onAttach={handleAttach} onBusy={setAttaching} />
        <AttachmentPreviews onRemove={removeDraftImage} artifactIds={attachments.map((artifact) => artifact.id)} project={{ ...project, artifacts: [...(project.artifacts ?? []), ...attachments] }} previewState={previewState} label="反馈截图" />
        <button className="button button--primary" type="submit" disabled={attaching}>保存反馈</button>
      </form>
      <div className="record-list">
        {feedback.length === 0 ? <p className="record-list__empty">还没有反馈，实际使用后把感受留在当前阶段。</p> : feedback.map((item) => {
          const relatedValidations = validations.filter((validation) => validation.feedbackId === item.id)
          return (
            <article className="record-item feedback-record" key={item.id}>
              <div className="feedback-record__heading">
                <strong>{item.summary}</strong>
                {onDelete && <DeleteAction label="删除反馈" onDelete={() => onDelete(item.id)} />}
                <small>{stageLabel(project, item.stageId)}</small>
              </div>
              <span>{item.expectedResult}</span>
              <p className="feedback-record__steps">复现：{item.reproductionSteps}</p>
              <AttachmentPreviews onRemove={onDeleteImage} artifactIds={item.artifactIds ?? []} project={project} previewState={previewState} label="反馈截图" />
              <div className="feedback-modification">
                <div className="feedback-relation__heading">
                  <strong>修改说明</strong>
                  {modificationStatus[item.id] === 'saved' && <small>已保存</small>}
                  {modificationStatus[item.id] === 'failed' && <small>保存失败</small>}
                </div>
                {onSaveModification ? (
                  <>
                    <textarea aria-label="修改说明" rows={2} value={modificationNotes[item.id] ?? ''} placeholder="记录为这条反馈做了什么修改" onChange={(event) => setModificationNotes((current) => ({ ...current, [item.id]: event.target.value }))} />
                    <button className="button button--quiet" type="button" disabled={savingModification[item.id]} onClick={() => void handleSaveModification(item.id)}>
                      {savingModification[item.id] ? '正在保存…' : '保存修改说明'}
                    </button>
                  </>
                ) : (
                  <p>{item.modificationNote || '暂无修改说明'}</p>
                )}
              </div>
              <div className="feedback-validations">
                <strong>验证关联</strong>
                {relatedValidations.length === 0 ? <p>还没有关联验证</p> : relatedValidations.map((validation) => (
                  <div className="feedback-validation" key={validation.id}>
                    <strong className={`result-label result-label--${validation.result}`}>验证：{resultLabels[validation.result]}</strong>
                    <span>{validation.notes}</span>
                    <small>验证阶段：{stageLabel(project, validation.stageId)}</small>
                    <AttachmentPreviews artifactIds={validation.artifactIds ?? []} project={project} previewState={previewState} label="验证截图预览" />
                  </div>
                ))}
              </div>
            </article>
          )
        })}
        {validations.some((validation) => !validation.feedbackId) && (
          <div className="feedback-legacy-validations">
            <strong>历史验证</strong>
            <p>旧记录没有关联反馈，仍保留在这里。</p>
            {validations.filter((validation) => !validation.feedbackId).map((validation) => <span key={validation.id}>未关联反馈 · {validation.notes}</span>)}
          </div>
        )}
      </div>
    </section>
  )
}
