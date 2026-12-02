import { useState } from 'react'
import type { ArtifactRecord, FeedbackInput, ProjectRecord, WorkflowStageId } from '../../../shared/types'

interface FeedbackPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onAdd: (input: FeedbackInput) => void
  onAttach: (stageId: WorkflowStageId, taskId: string | null) => Promise<ArtifactRecord | null>
}

export default function FeedbackPanel({ project, stageId, onAdd, onAttach }: FeedbackPanelProps) {
  const [summary, setSummary] = useState('')
  const [reproductionSteps, setReproductionSteps] = useState('')
  const [expectedResult, setExpectedResult] = useState('')
  const [attachments, setAttachments] = useState<ArtifactRecord[]>([])
  const [attaching, setAttaching] = useState(false)
  const feedback = project.feedback.filter((item) => item.stageId === stageId).slice().reverse()

  async function handleAttach() {
    setAttaching(true)
    try {
      const taskId = project.tasks.find((task) => task.id === project.currentTaskId && task.stageId === stageId)?.id ?? null
      const artifact = await onAttach(stageId, taskId)
      if (artifact) {
        setAttachments((current) => [...current, artifact])
      }
    } finally {
      setAttaching(false)
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!summary.trim() || !reproductionSteps.trim() || !expectedResult.trim()) {
      return
    }
    onAdd({
      stageId,
      taskId: project.currentTaskId,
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
        <div className="attachment-row">
          <button className="button button--quiet" type="button" disabled={attaching} onClick={() => void handleAttach()}>
            {attaching ? '正在复制…' : '添加截图'}
          </button>
          <div className="attachment-list">
            {attachments.map((artifact) => <span className="attachment-chip" key={artifact.id}>{artifact.name}</span>)}
          </div>
        </div>
        <button className="button button--primary" type="submit">保存反馈</button>
      </form>
      <div className="record-list">
        {feedback.length === 0 ? <p className="record-list__empty">还没有反馈，实际使用后把感受留在当前阶段。</p> : feedback.map((item) => (
          <article className="record-item" key={item.id}>
            <strong>{item.summary}</strong>
            <span>{item.expectedResult}</span>
            {item.artifactIds.length > 0 && <small>附件 {item.artifactIds.length} 个</small>}
          </article>
        ))}
      </div>
    </section>
  )
}
