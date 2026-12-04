import { useState } from 'react'
import type { ProjectRecord } from '../../../shared/types'

interface ProjectHeaderProps {
  onSaveDescription: (value: string) => Promise<boolean>
  project: ProjectRecord
  onPause: () => void
  onResume: () => void
  theme: 'night' | 'day'
  onToggleTheme: () => void
}

export default function ProjectHeader({ project, onSaveDescription, onPause, onResume, theme, onToggleTheme }: ProjectHeaderProps) {
  const description = project.description ?? project.planning?.problemDefinition.problem ?? ''
  const [draft, setDraft] = useState<string | null>(null)
  const completedStages = project.stages.filter((stage) => stage.status === 'completed').length
  const progress = Math.round((completedStages / project.stages.length) * 100)
  const isPaused = project.status === 'paused'

  return (
    <header className="project-header">
      <div className="project-header__identity">
        <p className="eyebrow">PROJECT / {project.id.slice(-6).toUpperCase()}</p>
        <h1>{project.name}</h1>
        <p className="project-path" title={project.rootPath}>{project.rootPath}</p>
        <div className="project-header__resume-line">
          <span>当前阶段 <strong>{project.resumeSnapshot.currentStage}</strong></span>
          <span>当前任务 <strong>{project.resumeSnapshot.currentTask ?? '尚未指定'}</strong></span>
          <span>最近完成 <strong>{project.resumeSnapshot.recentCompletion ?? '尚未记录'}</strong></span>
        </div>
      </div>
      <section className="project-intro" aria-label="项目简介">
        <div><strong>项目简介</strong>{draft === null && <button type="button" className="text-button" onClick={() => setDraft(description)}>{description ? '编辑简介' : '添加简介'}</button>}</div>
        {draft === null ? <p>{description || '用一句话介绍这个项目的用途。'}</p> : <form onSubmit={async event => {
          event.preventDefault()
          if (await onSaveDescription(draft.trim())) setDraft(null)
        }}>
          <textarea autoFocus aria-label="项目简介" rows={2} value={draft} onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="text-button">保存简介</button>
          <button type="button" className="text-button" onClick={() => setDraft(null)}>取消</button>
        </form>}
      </section>
      <div className="project-header__controls">
        <div className="progress-chip">
          <span>流程进度</span>
          <strong>{progress}%</strong>
          <span className="progress-chip__bar"><span style={{ width: `${progress}%` }} /></span>
        </div>
        <button className="theme-toggle button button--quiet" type="button" onClick={onToggleTheme} aria-label={`切换到${theme === 'night' ? '白天' : '夜间'}主题`}>
          <span aria-hidden="true">{theme === 'night' ? '☼' : '◐'}</span>
          {theme === 'night' ? '夜间' : '白天'}
        </button>
        {project.status === 'completed' ? <span className="status-pill status-pill--completed">已交付</span> : isPaused ? (
          <button className="button button--primary" type="button" onClick={onResume}>恢复项目</button>
        ) : (
          <button className="button button--quiet" type="button" onClick={onPause}>暂停记录</button>
        )}
      </div>
    </header>
  )
}
