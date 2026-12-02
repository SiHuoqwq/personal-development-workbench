import { useState } from 'react'
import type { WorkflowStage } from '../../../shared/types'

interface ConfirmGateProps {
  stage: WorkflowStage
  onConfirm: (note: string) => void
}

export default function ConfirmGate({ stage, onConfirm }: ConfirmGateProps) {
  const [note, setNote] = useState('')

  return (
    <div className="confirm-gate">
      <div className="confirm-gate__signal" aria-hidden="true">!</div>
      <div className="confirm-gate__body">
        <strong>这里需要你的确认</strong>
        <p>确认“{stage.title}”已经达到进入下一阶段的条件。</p>
        <textarea
          aria-label="确认备注"
          placeholder="可以补充这次确认的依据…"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
        />
        <button className="button button--primary" type="button" onClick={() => onConfirm(note)}>
          确认阶段
        </button>
      </div>
    </div>
  )
}
