interface ImportProjectDialogProps {
  open: boolean
  busy: boolean
  onClose: () => void
  onPickFolder: () => void
}

export default function ImportProjectDialog({
  open,
  busy,
  onClose,
  onPickFolder,
}: ImportProjectDialogProps) {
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
          工作台会关联这个本地文件夹，并从问题定义阶段开始维护开发进度。
        </p>
        <div className="dialog__actions">
          <button className="button button--quiet" type="button" onClick={onClose}>取消</button>
          <button className="button button--primary" type="button" disabled={busy} onClick={onPickFolder}>
            {busy ? '正在导入…' : '选择项目文件夹'}
          </button>
        </div>
      </section>
    </div>
  )
}
