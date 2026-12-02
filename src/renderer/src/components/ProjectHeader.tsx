import type { ProjectRecord } from '../../../shared/types'

interface ProjectHeaderProps {
  project: ProjectRecord
  onPause: () => void
  onResume: () => void
}

export default function ProjectHeader({ project, onPause, onResume }: ProjectHeaderProps) {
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
      <div className="project-header__controls">
        <div className="progress-chip">
          <span>流程进度</span>
          <strong>{progress}%</strong>
          <span className="progress-chip__bar"><span style={{ width: `${progress}%` }} /></span>
        </div>
        {isPaused ? (
          <button className="button button--primary" type="button" onClick={onResume}>恢复项目</button>
        ) : (
          <button className="button button--quiet" type="button" onClick={onPause}>暂停记录</button>
        )}
      </div>
    </header>
  )
}
