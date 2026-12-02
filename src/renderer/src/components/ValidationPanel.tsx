import { useState } from 'react'
import type { ArtifactRecord, ProjectRecord, ValidationInput, ValidationResult, WorkflowStageId } from '../../../shared/types'

interface ValidationPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onAdd: (input: ValidationInput) => void
  onAttach: (stageId: WorkflowStageId, taskId: string | null) => Promise<ArtifactRecord | null>
}

const resultLabels: Record<ValidationResult, string> = {
  passed: '通过',
  failed: '未通过',
  'needs-iteration': '需要继续迭代',
}

export default function ValidationPanel({ project, stageId, onAdd, onAttach }: ValidationPanelProps) {
  const [result, setResult] = useState<ValidationResult>('passed')
  const [notes, setNotes] = useState('')
  const [attachments, setAttachments] = useState<ArtifactRecord[]>([])
  const [attaching, setAttaching] = useState(false)
  const validations = project.validations.filter((item) => item.stageId === stageId).slice().reverse()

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
    if (!notes.trim()) {
      return
    }
    onAdd({
      stageId,
      taskId: project.currentTaskId,
      result,
      notes,
      artifactIds: attachments.map((artifact) => artifact.id),
    })
    setNotes('')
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
        <label className="validation-form__notes">
          验证说明
          <textarea aria-label="验证说明" rows={3} placeholder="记录运行方式、结果和仍需处理的地方" required value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <div className="attachment-row">
          <button className="button button--quiet" type="button" disabled={attaching} onClick={() => void handleAttach()}>
            {attaching ? '正在复制…' : '添加验证截图'}
          </button>
          <div className="attachment-list">
            {attachments.map((artifact) => <span className="attachment-chip" key={artifact.id}>{artifact.name}</span>)}
          </div>
        </div>
        <button className="button button--primary" type="submit">保存验证</button>
      </form>
      <div className="record-list">
        {validations.length === 0 ? <p className="record-list__empty">还没有验证记录，完成修改后从这里留下结果。</p> : validations.map((item) => (
          <article className="record-item" key={item.id}>
            <strong className={`result-label result-label--${item.result}`}>{resultLabels[item.result]}</strong>
            <span>{item.notes}</span>
            {item.artifactIds.length > 0 && <small>附件 {item.artifactIds.length} 个</small>}
          </article>
        ))}
      </div>
    </section>
  )
}
