import { useRef, useState } from 'react'

export default function ImageDropZone({ label, onAttach, onBusy }: {
  label: string
  onAttach: (file?: File) => Promise<void>
  onBusy: (busy: boolean) => void
}) {
  const locked = useRef(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function attach(files?: File[]) {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    onBusy(true)
    setError('')
    try {
      if (!files) await onAttach()
      else for (const file of files) {
        if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)) throw new Error('支持 PNG、JPEG、WebP 和 GIF 图片')
        await onAttach(file)
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : '上传失败，请重试')
    } finally {
      locked.current = false
      setBusy(false)
      onBusy(false)
    }
  }
  return <div className={`image-drop-zone ${dragging ? 'is-dragging' : ''}`} tabIndex={0} role="group" aria-label={label + '上传区'}
    onClick={event => { if (event.target === event.currentTarget) event.currentTarget.focus() }}
    onDragOver={event => { event.preventDefault(); setDragging(true) }}
    onDragLeave={() => setDragging(false)}
    onDrop={event => { event.preventDefault(); setDragging(false); void attach(Array.from(event.dataTransfer.files)) }}
    onPaste={event => {
      const files = Array.from(event.clipboardData.items).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter((file): file is File => !!file)
      if (files.length) { event.preventDefault(); void attach(files) }
    }}>
    <button className="button button--quiet" type="button" disabled={busy} onClick={() => void attach()}>{busy ? '正在添加…' : label}</button>
    <span>拖入图片，或点击此处后按 Ctrl+V 粘贴</span>
    {error && <small role="alert">{error}</small>}
  </div>
}
