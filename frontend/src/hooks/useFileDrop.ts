import { useEffect, useState } from 'react'

export type DropState = 'ready' | 'over'

export const hasFiles = (event: { dataTransfer: DataTransfer | null }) =>
  event.dataTransfer?.types.includes('Files') ?? false

/** ファイルをつかんだまま、ブラウザの画面内にいるか */
const useIsDraggingFiles = () => {
  const [isDragging, setIsDragging] = useState(false)
  useEffect(() => {
    const start = (event: DragEvent) => {
      if (hasFiles(event)) setIsDragging(true)
    }
    const end = () => setIsDragging(false)
    // 要素の間を移っただけのときは移動先が入る。空なら画面の外に出たか、取りやめた
    const leave = (event: DragEvent) => {
      if (event.relatedTarget === null) end()
    }
    window.addEventListener('dragenter', start)
    window.addEventListener('dragover', start)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', end)
    // 取りやめの通知が来ないことがある。ドラッグ中には起きない普通のマウス移動でも終わりとみなす
    window.addEventListener('pointermove', end)
    return () => {
      window.removeEventListener('dragenter', start)
      window.removeEventListener('dragover', start)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', end)
      window.removeEventListener('pointermove', end)
    }
  }, [])
  return isDragging
}

/**
 * 要素をファイルの置き場所にする。`onFiles` がないときは受け付けない。
 * `dropState` は、ファイルが画面に入ると `ready`、この要素の上に来ると `over` になる
 */
export const useFileDrop = (onFiles: ((files: File[]) => void) | undefined) => {
  const isDragging = useIsDraggingFiles()
  const [isDragOver, setIsDragOver] = useState(false)
  const dropHandlers = onFiles && {
    onDragOver: (event: React.DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
      setIsDragOver(true)
    },
    onDragLeave: (event: React.DragEvent) => {
      if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
      setIsDragOver(false)
    },
    onDrop: (event: React.DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      setIsDragOver(false)
      onFiles(Array.from(event.dataTransfer.files))
    },
  }
  const dropState: DropState | null = !onFiles || !isDragging ? null : isDragOver ? 'over' : 'ready'
  return { dropState, dropHandlers }
}
