import type { WorkflowStageId } from '../../../shared/types'

import { useState } from 'react'

interface ImportProjectDialogProps {
  open: boolean
  busy: boolean
  onClose: () => void
  onPickFolder: (startingStageId?: WorkflowStageId) => void
}

export default function ImportProjectDialog({
  open,
  busy,
  onClose,
  onPickFolder,
}: ImportProjectDialogProps) {
  const [startingStageId, setStartingStageId] = useState<WorkflowStageId>('problem-definition')
  if (!open) {
    return null
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="import-dialog-title">
        <div className="dialog__header">
          <div>
            <p className="eyebrow">PROJECT ONBOARDING</p>
            <h2 id="import-dialog-title">导入一个真实项目</h2>
          </div>
          <button className="icon-button" type="button" aria-label="关闭" onClick={onClose}>×</button>
        </div>
        <p className="dialog__copy">
          工作台会关联这个本地文件夹，并从你选择的阶段开始维护开发进度。
        </p>
        <label>
          从哪个阶段开始
          <select aria-label="从哪个阶段开始" value={startingStageId} onChange={(event) => setStartingStageId(event.target.value as WorkflowStageId)}>
            <option value="problem-definition">问题定义</option>
            <option value="solution-comparison">方案比较</option>
            <option value="solution-confirmation">方案确认</option>
            <option value="task-breakdown">任务拆解</option>
            <option value="implementation">实现</option>
            <option value="actual-use">实际使用</option>
            <option value="feedback">反馈</option>
            <option value="modification">修改</option>
            <option value="validation">验证</option>
            <option value="delivery-or-iteration">交付或继续迭代</option>
          </select>
        </label>
        <div className="dialog__actions">
          <button className="button button--quiet" type="button" onClick={onClose}>取消</button>
          <button className="button button--primary" type="button" disabled={busy} onClick={() => onPickFolder(startingStageId)}>
            {busy ? '正在导入…' : '选择项目文件夹'}
          </button>
        </div>
      </section>
    </div>
  )
}
