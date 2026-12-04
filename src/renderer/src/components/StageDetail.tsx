import { useState } from 'react'
import type { AddTaskInput, ProjectRecord, TaskRecord, WorkflowStageId } from '../../../shared/types'
import DeleteAction from './DeleteAction'
import ConfirmGate from './ConfirmGate'

interface StageDetailProps {
  project: ProjectRecord
  stageId: WorkflowStageId
  onDeleteTask?: (id: string) => Promise<boolean>
  onAddTask: (input: AddTaskInput) => void
  onActivateTask: (taskId: string) => void
  onCompleteTask: (taskId: string, note: string) => void
  onConfirmStage: (note: string) => void
  onAdvanceStage: () => void
  onUpdate?: (change: (project: ProjectRecord) => ProjectRecord) => Promise<boolean>
  onCompleteDelivery?: () => void
  onStartNewIteration?: () => void
}

function TaskRow({ task, canAct, onDelete, onActivate, onComplete }: {
  task: TaskRecord
  onDelete?: () => Promise<boolean>
  canAct: boolean
  onActivate: () => void
  onComplete: (note: string) => void
}) {
  const isActive = task.status === 'in-progress'
  const isCompleted = task.status === 'completed'
  const [confirming, setConfirming] = useState(false)
  const [note, setNote] = useState('')
  return (
    <article className={`task-row ${isActive ? 'task-row--active' : ''} ${isCompleted ? 'task-row--completed' : ''}`}>
      <span className="task-row__status" aria-hidden="true">{isCompleted ? '✓' : isActive ? '●' : '○'}</span>
      <div className="task-row__body">
        <strong>{task.title}</strong>
        <small>{task.completionCriteria}</small>
      </div>
      {!isCompleted && canAct && (
        <div className="task-row__actions">
          {!isActive && <button className="text-button" type="button" onClick={onActivate}>开始</button>}
          {isActive && !confirming && <button className="text-button text-button--accent" type="button" onClick={() => setConfirming(true)}>完成</button>}
          {isActive && confirming && (
            <div className="task-completion-confirm">
              <textarea aria-label="完成说明" rows={2} placeholder="记录完成依据" value={note} onChange={(event) => setNote(event.target.value)} />
              <div>
                <button className="text-button" type="button" onClick={() => setConfirming(false)}>取消</button>
                <button className="text-button text-button--accent" type="button" onClick={() => onComplete(note)}>确认完成</button>
              </div>
            </div>
          )}
        </div>
      )}
      {onDelete && <DeleteAction label="删除任务" onDelete={onDelete} />}
    </article>
  )
}

export default function StageDetail({
  project,
  stageId,
  onAddTask,
  onDeleteTask,
  onActivateTask,
  onCompleteTask,
  onConfirmStage,
  onAdvanceStage,
  onUpdate,
  onCompleteDelivery,
  onStartNewIteration,
}: StageDetailProps) {
  const stage = project.stages.find((candidate) => candidate.id === stageId)
  const [title, setTitle] = useState('')
  const [completionCriteria, setCompletionCriteria] = useState('')

  if (!stage) {
    return null
  }

  const currentStage = stage
  const tasks = project.tasks.filter((task) => task.stageId === currentStage.id)
  const isCurrent = project.currentStageId === currentStage.id
  const isLastStage = currentStage.order === Math.max(...project.stages.map((candidate) => candidate.order))

  if (project.status === 'completed' && isCurrent) {
    return (
      <section className="stage-detail panel">
        <div className="stage-detail__header">
          <div>
            <p className="eyebrow">DELIVERY COMPLETE</p>
            <h2>项目已完成交付</h2>
            <p className="stage-detail__description">可以保留当前记录，或者从问题定义阶段开始下一轮迭代。</p>
          </div>
          <span className="status-pill status-pill--completed">已完成</span>
        </div>
        {tasks.map(task => <TaskRow key={task.id} task={task} canAct={false} onActivate={() => {}} onComplete={() => {}} onDelete={onDeleteTask && (() => onDeleteTask(task.id))} />)}
        <div className="advance-strip">
          <div>
            <strong>准备下一轮</strong>
            <span>继续沿用已有项目记录和反馈。</span>
          </div>
          <button className="button button--primary" type="button" onClick={() => {
            if (onStartNewIteration) {
              onStartNewIteration()
            } else if (onUpdate) {
              void onUpdate((current) => ({ ...current, status: 'active' }))
            }
          }}>开始新一轮迭代</button>
        </div>
      </section>
    )
  }

  function handleAddTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim() || !completionCriteria.trim()) {
      return
    }
    onAddTask({ title, completionCriteria, stageId: currentStage.id })
    setTitle('')
    setCompletionCriteria('')
  }

  return (
    <section className="stage-detail panel">
      <div className="stage-detail__header">
        <div>
          <p className="eyebrow">STAGE {String(stage.order + 1).padStart(2, '0')}</p>
          <h2>{stage.title}</h2>
          <p className="stage-detail__description">{stage.description}</p>
        </div>
        <span className={`status-pill status-pill--${stage.status}`}>{stage.status === 'completed' ? '已完成' : isCurrent ? '当前阶段' : '待处理'}</span>
      </div>

      <div className="stage-detail__section-heading">
        <span>任务</span>
        <span className="muted-count">{tasks.length.toString().padStart(2, '0')}</span>
      </div>
      {stage.confirmationNote && <p className="stage-detail__description">确认备注：{stage.confirmationNote}</p>}
      <div className="task-list">
        {tasks.length === 0 ? (
          <div className="task-list__empty">还没有任务，把下一步拆成一个可以完成的动作。</div>
        ) : tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onDelete={onDeleteTask && (() => onDeleteTask(task.id))}
            canAct={isCurrent}
            onActivate={() => onActivateTask(task.id)}
            onComplete={(note) => onCompleteTask(task.id, note)}
          />
        ))}
      </div>

      {isCurrent && (
        <form className="task-form" onSubmit={handleAddTask}>
          <input aria-label="任务名称" placeholder="添加一个任务" value={title} onChange={(event) => setTitle(event.target.value)} />
          <input aria-label="完成条件" placeholder="完成条件" value={completionCriteria} onChange={(event) => setCompletionCriteria(event.target.value)} />
          <button className="button button--quiet" type="submit">添加任务</button>
        </form>
      )}

      {isCurrent && !stage.confirmedAt && <ConfirmGate stage={stage} onConfirm={onConfirmStage} />}
      {isCurrent && stage.confirmedAt && !isLastStage && (
        <div className="advance-strip">
          <div>
            <strong>阶段已确认</strong>
            <span>可以进入流程中的下一站。</span>
          </div>
          <button className="button button--primary" type="button" onClick={onAdvanceStage}>进入下一阶段</button>
        </div>
      )}
      {isCurrent && isLastStage && stage.confirmedAt && (
        <div className="advance-strip">
          <div>
            <strong>交付条件已确认</strong>
            <span>完成项目交付后，可以从头开始下一轮迭代。</span>
          </div>
          <button className="button button--primary" type="button" onClick={onCompleteDelivery}>完成项目交付</button>
        </div>
      )}
    </section>
  )
}
