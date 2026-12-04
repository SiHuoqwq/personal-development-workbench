import { useEffect, useState } from 'react'
import type { ProjectRecord, WorkflowStageId } from '../../../shared/types'
import { saveNextStep, type PlanningProject } from '../../../shared/project-planning'
import './planning-panels.css'

export interface ResumePanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onUpdate: (change: (project: ProjectRecord) => ProjectRecord) => Promise<boolean>
  onContinue: () => void
}

type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

function formatUpdatedAt(value: string): string {
  const date = new Date(value)
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function formatValidation(value: string | null): string {
  if (!value) {
    return '暂无验证记录'
  }
  return value
    .replace(/^passed(?=：|:)/, '通过')
    .replace(/^failed(?=：|:)/, '未通过')
    .replace(/^needs-iteration(?=：|:)/, '需要继续迭代')
}

export default function ResumePanel({ project, stageId, onUpdate, onContinue }: ResumePanelProps) {
  const planningProject = project as PlanningProject
  const [nextStep, setNextStep] = useState(planningProject.nextStep ?? project.resumeSnapshot.nextAction)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const stage = project.stages.find((candidate) => candidate.id === stageId)
  const currentTask = project.tasks.find((task) => task.id === project.currentTaskId)
  const recentSkills = [...new Set(project.activities.slice(-5).flatMap((activity) => activity.skills).filter(Boolean))]

  useEffect(() => {
    setNextStep((project as PlanningProject).nextStep ?? project.resumeSnapshot.nextAction)
    setSaveState('idle')
  }, [project.id, project.updatedAt, project.resumeSnapshot.nextAction, planningProject.nextStep])

  async function handleSaveNextStep() {
    setSaveState('saving')
    try {
      const saved = await onUpdate((current) => saveNextStep(current, nextStep))
      setSaveState(saved ? 'saved' : 'failed')
    } catch {
      setSaveState('failed')
    }
  }

  const statusMessage = saveState === 'saving'
    ? '保存中…'
    : saveState === 'saved'
      ? '已保存'
      : saveState === 'failed'
        ? '保存失败，请重试'
        : null

  return (
    <section className="resume-panel panel" aria-labelledby="resume-panel-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">RESUME / CONTEXT</p>
          <h2 id="resume-panel-heading">{project.status === 'completed' ? '已完成交付' : '继续工作'}</h2>
        </div>
        <span className="resume-panel__updated">更新于 {formatUpdatedAt(project.resumeSnapshot.updatedAt)}</span>
      </div>
      <div className="resume-grid">
        <div className="resume-card resume-card--wide">
          <span>当前阶段</span>
          <strong>{stage?.title ?? project.resumeSnapshot.currentStage}</strong>
        </div>
        <div className="resume-card resume-card--wide">
          <span>当前任务</span>
          <strong>{currentTask?.title ?? project.resumeSnapshot.currentTask ?? '暂无当前任务'}</strong>
        </div>
        <div className="resume-card resume-card--next">
          <span>下一步动作</span>
          {project.status === 'completed' ? <strong>{project.resumeSnapshot.nextAction}</strong> : <div className="resume-next-step">
            <input aria-label="项目下一步" value={nextStep} onChange={(event) => { setNextStep(event.target.value); setSaveState('idle') }} />
            <button className="button button--quiet" type="button" disabled={saveState === 'saving'} onClick={() => void handleSaveNextStep()}>保存下一步</button>
          </div>}
          {statusMessage && <span className={`planning-save-status planning-save-status--${saveState}`} role="status">{statusMessage}</span>}
        </div>
      </div>
      <div className="resume-details">
        <div className="resume-detail">
          <span>最近反馈</span>
          <p>{project.resumeSnapshot.recentFeedback ?? '暂无反馈记录'}</p>
        </div>
        <div className="resume-detail">
          <span>最近验证</span>
          <p>{formatValidation(project.resumeSnapshot.recentValidation)}</p>
        </div>
        <div className="resume-detail">
          <span>最近技能</span>
          {recentSkills.length > 0 ? <div className="resume-tags">{recentSkills.map((skill) => <span key={skill}>{skill}</span>)}</div> : <p>暂无技能记录</p>}
        </div>
      </div>
      <button className="button button--primary resume-panel__continue" type="button" onClick={onContinue}>{project.status === 'completed' ? '查看交付记录' : '继续当前工作'}</button>
    </section>
  )
}
