import { useState } from 'react'
import type { AddTaskInput, CodexPlanOutput, CodexProgressEvent, CodexTaskResult, ProjectRecord, WorkflowStageId } from '../../../shared/types'

interface CodexTaskPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onRun: (prompt: string, skills: string[], mode: 'plan' | 'develop', onProgress: (event: CodexProgressEvent) => void) => Promise<CodexTaskResult | null>
  onAddTask: (input: AddTaskInput) => void
}

export default function CodexTaskPanel({ project, stageId, onRun, onAddTask }: CodexTaskPanelProps) {
  const [prompt, setPrompt] = useState('请读取当前项目，结合当前阶段给出下一步任务拆解。')
  const [skillsText, setSkillsText] = useState('')
  const [mode, setMode] = useState<'plan' | 'develop'>('develop')
  const [resultMode, setResultMode] = useState<'plan' | 'develop' | null>(null)
  const [result, setResult] = useState<CodexTaskResult | null>(null)
  const [running, setRunning] = useState(false)
  const [adopted, setAdopted] = useState<Record<number, boolean>>({})
  const [progress, setProgress] = useState<CodexProgressEvent[]>([])

  async function handleRun() {
    if (!prompt.trim()) return
    setRunning(true)
    setProgress([])
    try {
      setResultMode(mode)
      setResult(await onRun(prompt.trim(), skillsText.split(',').map((skill) => skill.trim()).filter(Boolean), mode, (event) => {
        setProgress((current) => [...current.slice(-3), event])
      }))
      setAdopted({})
    } finally {
      setRunning(false)
    }
  }

  function adoptTask(plan: CodexPlanOutput, index: number) {
    const task = plan.tasks[index]
    if (!task || adopted[index]) return
    onAddTask({
      title: task.title,
      description: task.description,
      completionCriteria: task.completionCriteria,
      dependencies: task.dependencies,
      stageId,
    })
    setAdopted((current) => ({ ...current, [index]: true }))
  }

  const plan = result?.structured
  return (
    <section className="codex-task-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">CODEX / TASK PLANNING</p>
          <h2>让 Codex 拆下一步</h2>
        </div>
          <span className="panel-heading__meta">可在 Codex 中开发并同步工作台</span>
      </div>
      <label>
        这次想让 Codex 分析什么
        <textarea aria-label="Codex需求" rows={3} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
      </label>
      <label>
        需要使用的技能
        <input aria-label="Codex技能" placeholder="例如 frontend-design, systematic-debugging" value={skillsText} onChange={(event) => setSkillsText(event.target.value)} />
      </label>
      <label>
        Codex 工作模式
        <select aria-label="Codex工作模式" value={mode} onChange={(event) => setMode(event.target.value as 'plan' | 'develop')}>
          <option value="develop">在项目中开发并同步工作台</option>
          <option value="plan">只读分析和任务拆解</option>
        </select>
      </label>
      <button className="button button--primary" type="button" disabled={running} onClick={() => void handleRun()}>
        {running ? 'Codex 工作中…' : mode === 'develop' ? '在 Codex 中开发' : '运行 Codex 分析'}
      </button>
      {running && progress.length > 0 && (
        <div className="codex-progress" role="status" aria-live="polite">
          {progress.map((event, index) => <span key={`${event.type}-${index}`}>{event.message}</span>)}
        </div>
      )}
      {result && !plan && <pre className="codex-response">{result.response}</pre>}
      {plan && (
        <div className="codex-plan">
          <strong>{plan.summary}</strong>
          <p>下一步：{plan.nextAction}</p>
          {plan.tasks.map((task, index) => (
            <article className="codex-task" key={`${task.title}-${index}`}>
              <div><strong>{task.title}</strong><span>{task.description}</span><small>完成条件：{task.completionCriteria}</small></div>
              {resultMode === 'develop' ? <span className="codex-task__synced">已同步到工作台</span> : <button className="button button--quiet" type="button" disabled={adopted[index]} onClick={() => adoptTask(plan, index)}>{adopted[index] ? '已加入任务' : '加入当前阶段'}</button>}
            </article>
          ))}
        </div>
      )}
      {plan?.workbench && resultMode === 'develop' && <p className="codex-sync-status" role="status">工作台记录已根据 Codex 结果同步</p>}
      <p className="codex-note">当前项目：{project.name}</p>
    </section>
  )
}
