import { useState } from 'react'
import type { AiActivityInput, ProjectRecord, WorkflowStageId } from '../../../shared/types'
import ExternalAiRecordDialog from './ExternalAiRecordDialog'

interface ActivityPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onRecord: (input: AiActivityInput) => void
}

export default function ActivityPanel({ project, stageId, onRecord }: ActivityPanelProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const stageActivities = project.activities
    .filter((activity) => activity.stageId === stageId)
    .slice()
    .reverse()
  const taskId = project.tasks.find((task) => task.id === project.currentTaskId && task.stageId === stageId)?.id ?? null

  return (
    <section className="activity-panel panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">AI WORK / TOOLCHAIN</p>
          <h2>AI 工作记录</h2>
        </div>
        <button className="button button--quiet" type="button" onClick={() => setDialogOpen(true)}>记录 AI 工作</button>
      </div>
      <div className="activity-summary">
        <span>最近使用</span>
        <div className="tag-list">
          {project.resumeSnapshot.recentAiTools.length === 0
            ? <span className="tag-list__empty">尚未记录 AI 工具</span>
            : project.resumeSnapshot.recentAiTools.map((tool) => <span className="tool-tag" key={tool}>{tool}</span>)}
        </div>
      </div>
      <div className="activity-list">
        {stageActivities.length === 0 ? (
          <div className="activity-list__empty">当前阶段还没有 AI 工作记录，完成一次对话后把结果挂在这里。</div>
        ) : stageActivities.map((activity) => (
          <article className="activity-row" key={activity.id}>
            <div className="activity-row__meta">
              <span className="tool-tag">{activity.tool}</span>
              <time>{new Date(activity.createdAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
            </div>
            <strong>{activity.goal}</strong>
            <p>{activity.result}</p>
            <div className="activity-row__footer">
              <div className="tag-list">
                {activity.skills.map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}
              </div>
              {activity.nextAction && <span className="activity-next">下一步：{activity.nextAction}</span>}
            </div>
            {activity.files.length > 0 && <small className="activity-files">文件：{activity.files.join(' · ')}</small>}
          </article>
        ))}
      </div>
      <ExternalAiRecordDialog
        open={dialogOpen}
        stageId={stageId}
        taskId={taskId}
        onClose={() => setDialogOpen(false)}
        onSubmit={onRecord}
      />
    </section>
  )
}
