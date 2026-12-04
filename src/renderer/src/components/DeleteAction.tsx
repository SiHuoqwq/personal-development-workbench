import { useState } from 'react'

export default function DeleteAction({ label, detail, onDelete }: {
  label: string
  detail?: string
  onDelete: () => Promise<boolean>
}) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!confirm) return <button className="text-button delete-action" type="button" onClick={() => setConfirm(true)}>{label}</button>
  return <span className="delete-confirm">
    {detail && <small>{detail}</small>}
    <button type="button" className="text-button delete-action" disabled={busy} onClick={async () => {
      setBusy(true)
      try { if (await onDelete()) setConfirm(false) } finally { setBusy(false) }
    }}>确认删除</button>
    <button type="button" className="text-button" disabled={busy} onClick={() => setConfirm(false)}>取消</button>
  </span>
}
