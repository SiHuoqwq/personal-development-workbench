import { useEffect, useState, type FormEvent } from 'react'
import type { ProjectRecord, WorkflowStageId } from '../../../shared/types'
import {
  choosePlanningOption,
  editPlanningOptions,
  editProblemDefinition,
  getPlanningRecord,
  isPlanningStage,
  savePlanningRecord,
  type PlanningOption,
  type PlanningRecord,
} from '../../../shared/project-planning'
import './planning-panels.css'

export interface StageDecisionProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onUpdate: (change: (project: ProjectRecord) => ProjectRecord) => Promise<boolean>
}

type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

function createOption(name: string): PlanningOption {
  return {
    id: `planning-option-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    pros: [],
    cons: [],
  }
}

function linesToText(lines: string[]): string {
  return lines.join('\n')
}

function textToLines(value: string): string[] {
  return value.split('\n')
}

export default function StageDecision({ project, stageId, onUpdate }: StageDecisionProps) {
  const [planning, setPlanning] = useState<PlanningRecord>(() => getPlanningRecord(project))
  const [newOptionName, setNewOptionName] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('idle')

  useEffect(() => {
    setPlanning(getPlanningRecord(project))
    setSaveState('idle')
  }, [project, stageId])

  if (!isPlanningStage(stageId)) {
    return null
  }

  async function save(nextPlanning: PlanningRecord) {
    setSaveState('saving')
    try {
      const saved = await onUpdate((current) => savePlanningRecord(current, nextPlanning))
      setSaveState(saved ? 'saved' : 'failed')
      if (saved) {
        setPlanning(nextPlanning)
      }
    } catch {
      setSaveState('failed')
    }
  }

  function saveProblemDefinition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save(planning)
  }

  function addOption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newOptionName.trim()
    if (!name) {
      return
    }
    setPlanning((current) => editPlanningOptions(current, [...current.options, createOption(name)]))
    setNewOptionName('')
  }

  function updateOption(optionId: string, change: Partial<PlanningOption>) {
    setPlanning((current) => editPlanningOptions(
      current,
      current.options.map((option) => option.id === optionId ? { ...option, ...change } : option),
    ))
  }

  function removeOption(optionId: string) {
    setPlanning((current) => editPlanningOptions(
      current,
      current.options.filter((option) => option.id !== optionId),
    ))
  }

  function saveComparison(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save(planning)
  }

  function saveConfirmation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save(planning)
  }

  const selectedOption = planning.options.find((option) => option.id === planning.chosenOptionId)
  const statusMessage = saveState === 'saving'
    ? '保存中…'
    : saveState === 'saved'
      ? '已保存'
      : saveState === 'failed'
        ? '保存失败，请重试'
        : null

  if (stageId === 'problem-definition') {
    return (
      <section className="planning-panel panel" aria-labelledby="problem-definition-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">DECISION / PROBLEM</p>
            <h2 id="problem-definition-heading">问题定义</h2>
          </div>
          <span className="planning-panel__hint">先把要解决的事情说清楚</span>
        </div>
        <form className="planning-form" onSubmit={saveProblemDefinition}>
          <label>
            要解决的问题
            <textarea
              aria-label="要解决的问题"
              rows={3}
              value={planning.problemDefinition.problem}
              onChange={(event) => setPlanning((current) => editProblemDefinition(current, { problem: event.target.value }))}
              placeholder="当前哪里不顺畅，为什么值得解决？"
            />
          </label>
          <div className="planning-form__row">
            <label>
              目标用户
              <input
                aria-label="目标用户"
                value={planning.problemDefinition.targetUser}
                onChange={(event) => setPlanning((current) => editProblemDefinition(current, { targetUser: event.target.value }))}
                placeholder="谁会使用或受益？"
              />
            </label>
            <label>
              使用场景
              <input
                aria-label="使用场景"
                value={planning.problemDefinition.scenario}
                onChange={(event) => setPlanning((current) => editProblemDefinition(current, { scenario: event.target.value }))}
                placeholder="在什么情况下发生？"
              />
            </label>
          </div>
          <label>
            成功标准
            <textarea
              aria-label="成功标准"
              rows={2}
              value={planning.problemDefinition.successCriteria}
              onChange={(event) => setPlanning((current) => editProblemDefinition(current, { successCriteria: event.target.value }))}
              placeholder="完成后，怎样判断它真的有帮助？"
            />
          </label>
          <div className="planning-form__footer">
            <button className="button button--primary" type="submit" disabled={saveState === 'saving'}>保存问题定义</button>
            {statusMessage && <span className={`planning-save-status planning-save-status--${saveState}`} role="status">{statusMessage}</span>}
          </div>
        </form>
      </section>
    )
  }

  if (stageId === 'solution-comparison') {
    return (
      <section className="planning-panel panel" aria-labelledby="solution-comparison-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">DECISION / OPTIONS</p>
            <h2 id="solution-comparison-heading">方案比较</h2>
          </div>
          <span className="planning-panel__hint">把取舍留下来，方便以后重看</span>
        </div>
        <form className="planning-option-add" onSubmit={addOption}>
          <input aria-label="新方案名称" value={newOptionName} onChange={(event) => setNewOptionName(event.target.value)} placeholder="添加一个候选方案" />
          <button className="button button--quiet" type="submit">添加方案</button>
        </form>
        <form className="planning-form" onSubmit={saveComparison}>
          <div className="planning-options">
            {planning.options.length === 0 ? (
              <p className="planning-empty">还没有候选方案，先添加至少一个可比较的选择。</p>
            ) : planning.options.map((option, index) => (
              <article className="planning-option" key={option.id}>
                <div className="planning-option__heading">
                  <span className="planning-option__index">{String(index + 1).padStart(2, '0')}</span>
                  <input aria-label={`方案 ${index + 1} 名称`} value={option.name} onChange={(event) => updateOption(option.id, { name: event.target.value })} />
                  <button className="planning-remove" type="button" onClick={() => removeOption(option.id)}>移除</button>
                </div>
                <div className="planning-form__row">
                  <label>
                    优点
                    <textarea aria-label={`方案 ${index + 1} 优点`} rows={3} value={linesToText(option.pros)} onChange={(event) => updateOption(option.id, { pros: textToLines(event.target.value) })} placeholder="每行写一个优点" />
                  </label>
                  <label>
                    缺点
                    <textarea aria-label={`方案 ${index + 1} 缺点`} rows={3} value={linesToText(option.cons)} onChange={(event) => updateOption(option.id, { cons: textToLines(event.target.value) })} placeholder="每行写一个缺点" />
                  </label>
                </div>
              </article>
            ))}
          </div>
          <label>
            当前选择
            <select aria-label="当前选择" value={planning.chosenOptionId ?? ''} onChange={(event) => setPlanning((current) => choosePlanningOption(current, event.target.value || null, current.chosenOptionRationale))}>
              <option value="">尚未选择</option>
              {planning.options.map((option) => <option key={option.id} value={option.id}>{option.name || '未命名方案'}</option>)}
            </select>
          </label>
          <label>
            选择理由
            <textarea aria-label="选择理由" rows={3} value={planning.chosenOptionRationale} onChange={(event) => setPlanning((current) => choosePlanningOption(current, current.chosenOptionId, event.target.value))} placeholder="为什么这个方案更适合当前目标和约束？" />
          </label>
          <div className="planning-form__footer">
            <button className="button button--primary" type="submit" disabled={saveState === 'saving'}>保存方案决策</button>
            {statusMessage && <span className={`planning-save-status planning-save-status--${saveState}`} role="status">{statusMessage}</span>}
          </div>
        </form>
      </section>
    )
  }

  return (
    <section className="planning-panel panel" aria-labelledby="solution-confirmation-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">DECISION / CONFIRMATION</p>
          <h2 id="solution-confirmation-heading">方案确认</h2>
        </div>
        <span className="planning-panel__hint">确认后再进入任务拆解</span>
      </div>
      <div className="planning-confirmation">
        <span className="planning-confirmation__label">已选方案</span>
        <strong>{selectedOption?.name || '尚未选择方案'}</strong>
        {selectedOption && <div className="planning-confirmation__columns"><div><span>优点</span><p>{selectedOption.pros.join('、') || '尚未记录'}</p></div><div><span>缺点</span><p>{selectedOption.cons.join('、') || '尚未记录'}</p></div></div>}
      </div>
      <form className="planning-form" onSubmit={saveConfirmation}>
        <label>
          最终选择理由
          <textarea aria-label="最终选择理由" rows={4} value={planning.chosenOptionRationale} onChange={(event) => setPlanning((current) => choosePlanningOption(current, current.chosenOptionId, event.target.value))} placeholder="写下这次决策依赖的目标、约束和判断。" />
        </label>
        <div className="planning-form__footer">
          <button className="button button--primary" type="submit" disabled={saveState === 'saving'}>保存确认记录</button>
          {statusMessage && <span className={`planning-save-status planning-save-status--${saveState}`} role="status">{statusMessage}</span>}
        </div>
      </form>
    </section>
  )
}
