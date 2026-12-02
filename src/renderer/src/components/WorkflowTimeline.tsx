import type { ProjectRecord, WorkflowStageId } from '../../../shared/types'

interface WorkflowTimelineProps {
  project: ProjectRecord
  selectedStageId: WorkflowStageId
  onSelectStage: (stageId: WorkflowStageId) => void
}

const statusLabels = {
  'not-started': '未开始',
  'in-progress': '进行中',
  'awaiting-confirmation': '等待确认',
  'waiting-feedback': '等待反馈',
  blocked: '已阻塞',
  completed: '已完成',
  paused: '已暂停',
}

export default function WorkflowTimeline({ project, selectedStageId, onSelectStage }: WorkflowTimelineProps) {
  return (
    <section className="workflow-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">WORKFLOW MAP</p>
          <h2>开发流程</h2>
        </div>
        <span className="panel-heading__meta">{project.stages.length} 个阶段</span>
      </div>
      <div className="timeline" aria-label="开发流程时间线">
        {project.stages.map((stage, index) => (
          <button
            className={`timeline__item timeline__item--${stage.status} ${selectedStageId === stage.id ? 'timeline__item--selected' : ''}`}
            key={stage.id}
            type="button"
            onClick={() => onSelectStage(stage.id)}
          >
            <span className="timeline__rail" aria-hidden="true">
              <span className="timeline__node">{stage.status === 'completed' ? '✓' : String(index + 1).padStart(2, '0')}</span>
            </span>
            <span className="timeline__copy">
              <strong>{stage.title}</strong>
              <small>{statusLabels[stage.status]}</small>
            </span>
            {stage.id === project.currentStageId && <span className="timeline__current">当前</span>}
          </button>
        ))}
      </div>
    </section>
  )
}
