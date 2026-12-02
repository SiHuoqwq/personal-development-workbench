import { useState } from 'react'
import type { AiActivityInput, WorkflowStageId } from '../../../shared/types'

interface ExternalAiRecordDialogProps {
  open: boolean
  stageId: WorkflowStageId
  taskId: string | null
  onClose: () => void
  onSubmit: (input: AiActivityInput) => void
}

const commonTools = ['Codex', 'DSH', 'workbuddy']

export default function ExternalAiRecordDialog({
  open,
  stageId,
  taskId,
  onClose,
  onSubmit,
}: ExternalAiRecordDialogProps) {
  const [tool, setTool] = useState('Codex')
  const [customTool, setCustomTool] = useState('')
  const [skills, setSkills] = useState('')
  const [goal, setGoal] = useState('')
  const [result, setResult] = useState('')
  const [files, setFiles] = useState('')
  const [nextAction, setNextAction] = useState('')

  if (!open) {
    return null
  }

  function reset() {
    setTool('Codex')
    setCustomTool('')
    setSkills('')
    setGoal('')
    setResult('')
    setFiles('')
    setNextAction('')
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const selectedTool = tool === 'custom' ? customTool.trim() : tool
    if (!selectedTool || !goal.trim() || !result.trim()) {
      return
    }
    onSubmit({
      source: 'external',
      tool: selectedTool,
      skills: skills.split(',').map((skill) => skill.trim()).filter(Boolean),
      stageId,
      taskId,
      goal,
      result,
      files: files.split(',').map((file) => file.trim()).filter(Boolean),
      nextAction,
    })
    reset()
    onClose()
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <section className="dialog dialog--wide" role="dialog" aria-modal="true" aria-labelledby="activity-dialog-title">
        <div className="dialog__header">
          <div>
            <p className="eyebrow">EXTERNAL AI LOG</p>
            <h2 id="activity-dialog-title">记录 AI 工作</h2>
          </div>
          <button className="icon-button" type="button" aria-label="关闭" onClick={onClose}>×</button>
        </div>
        <p className="dialog__copy">把这次 AI 对话的目标、产出和下一步挂到当前阶段，重新打开项目时可以继续上下文。</p>
        <form className="record-form" onSubmit={handleSubmit}>
          <label>
            AI 工具
            <select aria-label="AI 工具" value={tool} onChange={(event) => setTool(event.target.value)}>
              {commonTools.map((candidate) => <option key={candidate} value={candidate}>{candidate}</option>)}
              <option value="custom">其他工具</option>
            </select>
          </label>
          {tool === 'custom' && (
            <label>
              工具名称
              <input aria-label="工具名称" value={customTool} onChange={(event) => setCustomTool(event.target.value)} />
            </label>
          )}
          <label>
            使用的 skill
            <input aria-label="使用的 skill" placeholder="多个 skill 用逗号分隔" value={skills} onChange={(event) => setSkills(event.target.value)} />
          </label>
          <label>
            工作目标
            <textarea aria-label="工作目标" rows={2} required value={goal} onChange={(event) => setGoal(event.target.value)} />
          </label>
          <label>
            工作结果
            <textarea aria-label="工作结果" rows={3} required value={result} onChange={(event) => setResult(event.target.value)} />
          </label>
          <label>
            涉及文件
            <input aria-label="涉及文件" placeholder="多个路径用逗号分隔" value={files} onChange={(event) => setFiles(event.target.value)} />
          </label>
          <label>
            下一步动作
            <input aria-label="下一步动作" value={nextAction} onChange={(event) => setNextAction(event.target.value)} />
          </label>
          <div className="dialog__actions">
            <button className="button button--quiet" type="button" onClick={onClose}>取消</button>
            <button className="button button--primary" type="submit">保存记录</button>
          </div>
        </form>
      </section>
    </div>
  )
}
