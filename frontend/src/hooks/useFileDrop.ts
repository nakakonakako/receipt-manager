import { useState } from 'react'

export const hasFiles = (event: { dataTransfer: DataTransfer | null }) =>
  event.dataTransfer?.types.includes('Files') ?? false

/** 要素をファイルの置き場所にする。`onFiles` がないときは受け付けない */
export const useFileDrop = (onFiles: ((files: File[]) => void) | undefined) => {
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
  return { isDragOver: isDragOver && onFiles !== undefined, dropHandlers }
}
