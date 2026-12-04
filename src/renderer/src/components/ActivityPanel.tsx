import { useState } from 'react'
import type { AiActivityInput, ProjectRecord, WorkflowStageId } from '../../../shared/types'
import DeleteAction from './DeleteAction'
import ExternalAiRecordDialog from './ExternalAiRecordDialog'

interface ActivityPanelProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onDelete?: (id: string) => Promise<boolean>
  onRecord: (input: AiActivityInput) => void
  onSelectStage: (stageId: WorkflowStageId) => void
  onCorrectHistory: (entryId: string, summary: string) => void
}

const historyLabels: Record<string, string> = {
  'project-imported': '项目导入',
  'stage-confirmed': '阶段确认',
  'stage-advanced': '阶段推进',
  'task-created': '创建任务',
  'task-activated': '开始任务',
  'task-completed': '完成任务',
  'project-paused': '项目暂停',
  'project-resumed': '项目恢复',
  'ai-activity-recorded': 'AI 工作',
  'artifact-added': '添加附件',
  'feedback-added': '提交反馈',
  'feedback-modified': '记录反馈修改',
  'validation-recorded': '验证记录',
  'stage-baseline-recorded': '导入阶段基线',
  'custom-stage-added': '添加自定义阶段',
  'project-delivered': '完成项目交付',
  'iteration-started': '开始新一轮迭代',
  'record-corrected': '记录修正',
}

export default function ActivityPanel({ project, stageId, onRecord, onDelete, onSelectStage, onCorrectHistory }: ActivityPanelProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null)
  const [correctionSummary, setCorrectionSummary] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState(0)
  const pageSize = 5
  const historyEnd = project.history.length - historyPage * pageSize
  const historyPageCount = Math.ceil(project.history.length / pageSize)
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
            {onDelete && <DeleteAction label="删除 AI 记录" onDelete={() => onDelete(activity.id)} />}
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
      <div className="history-section">
        <button type="button" className="history-toggle" aria-expanded={historyOpen} onClick={() => {
          setHistoryOpen(!historyOpen)
          setHistoryPage(0)
          setEditingHistoryId(null)
        }}>
          <span>项目历史</span>
          <span>{project.history.length} 条 · {historyOpen ? '收起 ▴' : '展开 ▾'}</span>
        </button>
        {historyOpen && <div className="history-list">
          {project.history.slice(Math.max(0, historyEnd - pageSize), historyEnd).reverse().map((entry) => {
            const task = entry.taskId ? project.tasks.find((candidate) => candidate.id === entry.taskId) : null
            return (
              <article className="history-row" key={entry.id}>
                <span className="history-row__marker" aria-hidden="true" />
                <div className="history-row__body">
                  <div className="history-row__meta">
                    <span>{historyLabels[entry.type] ?? entry.type}</span>
                    <time>{new Date(entry.createdAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                  </div>
                  <strong>{entry.summary}</strong>
                  <div className="history-row__links">
                    {entry.stageId && <button type="button" onClick={() => onSelectStage(entry.stageId!)}>阶段：{project.stages.find((stage) => stage.id === entry.stageId)?.title ?? entry.stageId}</button>}
                    {task && <span>任务：{task.title}</span>}
                    <span>来源：{entry.source === 'ai' ? 'AI' : entry.source === 'user' ? '你' : '系统'}</span>
                    {editingHistoryId === entry.id ? (
                      <div className="history-correction">
                        <input aria-label="修正内容" value={correctionSummary} onChange={(event) => setCorrectionSummary(event.target.value)} />
                        <button type="button" onClick={() => {
                          if (!correctionSummary.trim()) return
                          onCorrectHistory(entry.id, correctionSummary)
                          setEditingHistoryId(null)
                          setCorrectionSummary('')
                        }}>保存修正</button>
                        <button type="button" onClick={() => setEditingHistoryId(null)}>取消</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => {
                        setEditingHistoryId(entry.id)
                        setCorrectionSummary(entry.summary)
                      }}>修正</button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
          {historyPageCount > 1 && <nav className="history-pages" aria-label="项目历史分页">
            <button className="text-button" type="button" disabled={historyPage === 0} onClick={() => setHistoryPage(historyPage - 1)}>上一页</button>
            <span>{historyPage + 1} / {historyPageCount}</span>
            <button className="text-button" type="button" disabled={historyPage + 1 >= historyPageCount} onClick={() => setHistoryPage(historyPage + 1)}>下一页</button>
          </nav>}
        </div>}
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
