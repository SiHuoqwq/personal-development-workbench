import { useState } from 'react'
import type { ProjectRecord, WorkflowStageId } from '../../../shared/types'
import { addCustomStage } from '../../../shared/workflow-actions'

interface CustomStagePanelProps {
  project: ProjectRecord
  onUpdate: (change: (project: ProjectRecord) => ProjectRecord) => Promise<boolean>
}

export default function CustomStagePanel({ project, onUpdate }: CustomStagePanelProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [afterStageId, setAfterStageId] = useState<WorkflowStageId>(project.currentStageId)
  const [status, setStatus] = useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim() || !description.trim()) return
    const saved = await onUpdate((current) => addCustomStage(current, { title, description, afterStageId }))
    setStatus(saved ? '已添加自定义阶段' : '添加失败，请重试')
    if (saved) {
      setTitle('')
      setDescription('')
    }
  }

  return (
    <section className="custom-stage-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">WORKFLOW / CUSTOM STAGE</p>
          <h2>补充一个阶段</h2>
        </div>
        <span className="panel-heading__meta">适配不同项目的实际流程</span>
      </div>
      <form className="custom-stage-form" onSubmit={handleSubmit}>
        <label>阶段名称<input aria-label="自定义阶段名称" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="例如：接口联调" /></label>
        <label>阶段说明<textarea aria-label="自定义阶段说明" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="这个阶段需要完成什么" /></label>
        <label>插入位置<select aria-label="自定义阶段插入位置" value={afterStageId} onChange={(event) => setAfterStageId(event.target.value)}>{project.stages.slice().sort((left, right) => left.order - right.order).map((stage) => <option value={stage.id} key={stage.id}>{stage.title}之后</option>)}</select></label>
        <button className="button button--quiet" type="submit">添加阶段</button>
      </form>
      {status && <span className="planning-save-status" role="status">{status}</span>}
    </section>
  )
}
