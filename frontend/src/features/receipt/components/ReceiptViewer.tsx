import { Image } from 'lucide-react'
import React, { useState, useRef, useEffect } from 'react'
import type { ReceiptViewerProps } from '../types'

export const ReceiptViewer: React.FC<ReceiptViewerProps> = ({ urls }) => {
  const [transform, setTransform] = useState({ scale: 1, x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)

  const dragStartRef = useRef({ x: 0, y: 0 })
  const pinchRef = useRef({ distance: 1, scale: 1, x: 0, y: 0, cx: 0, cy: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  const getConstrainedTransform = (x: number, y: number, scale: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    const content = contentRef.current
    if (!rect || !content) return { x, y, scale }

    // 画像（周りの余白を含む）の端が表示枠の端を越えて離れないようにする。
    // 枠より大きいときは端まで動かせ、小さいときは枠の中に収める。
    const clamp = (value: number, frame: number, size: number) => {
      const scaled = size * scale
      const min = Math.min(0, frame - scaled)
      const max = Math.max(0, frame - scaled)
      return Math.min(Math.max(value, min), max)
    }

    return {
      scale,
      x: clamp(x, rect.width, content.offsetWidth),
      y: clamp(y, rect.height, content.offsetHeight),
    }
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = container.getBoundingClientRect()
      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top
      const delta = e.deltaY > 0 ? 0.9 : 1.1

      setTransform((prev) => {
        const newScale = Math.min(Math.max(0.5, prev.scale * delta), 5)
        const ratio = newScale / prev.scale
        const newX = mouseX - ratio * (mouseX - prev.x)
        const newY = mouseY - ratio * (mouseY - prev.y)

        return getConstrainedTransform(newX, newY, newScale)
      })
    }
    container.addEventListener('wheel', handleNativeWheel, { passive: false })
    return () => container.removeEventListener('wheel', handleNativeWheel)
  }, [])

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)
    dragStartRef.current = {
      x: e.clientX - transform.x,
      y: e.clientY - transform.y,
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    e.preventDefault()
    setTransform((prev) => {
      const newX = e.clientX - dragStartRef.current.x
      const newY = e.clientY - dragStartRef.current.y

      return getConstrainedTransform(newX, newY, prev.scale)
    })
  }

  const handleMouseUp = () => setIsDragging(false)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true)
      dragStartRef.current = {
        x: e.touches[0].clientX - transform.x,
        y: e.touches[0].clientY - transform.y,
      }
    } else if (e.touches.length === 2) {
      setIsDragging(false)
      const t1 = e.touches[0]
      const t2 = e.touches[1]
      const cx = (t1.clientX + t2.clientX) / 2
      const cy = (t1.clientY + t2.clientY) / 2
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY)
      pinchRef.current = {
        distance: dist,
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        cx,
        cy,
      }
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDragging) {
      setTransform((prev) => {
        const newX = e.touches[0].clientX - dragStartRef.current.x
        const newY = e.touches[0].clientY - dragStartRef.current.y

        return getConstrainedTransform(newX, newY, prev.scale)
      })
    } else if (e.touches.length === 2) {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return

      const t1 = e.touches[0]
      const t2 = e.touches[1]
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY)
      const cx = (t1.clientX + t2.clientX) / 2
      const cy = (t1.clientY + t2.clientY) / 2

      const initialDist = pinchRef.current.distance || 1
      const scaleRatio = dist / initialDist
      const newScale = Math.min(
        Math.max(0.5, pinchRef.current.scale * scaleRatio),
        5
      )

      const deltaX = cx - pinchRef.current.cx
      const deltaY = cy - pinchRef.current.cy

      const pannedX = pinchRef.current.x + deltaX
      const pannedY = pinchRef.current.y + deltaY

      const containerCx = pinchRef.current.cx - rect.left
      const containerCy = pinchRef.current.cy - rect.top

      const gestureRatio = newScale / pinchRef.current.scale

      const newX = containerCx - gestureRatio * (containerCx - pannedX)
      const newY = containerCy - gestureRatio * (containerCy - pannedY)

      setTransform(getConstrainedTransform(newX, newY, newScale))
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true)
      dragStartRef.current = {
        x: e.touches[0].clientX - transform.x,
        y: e.touches[0].clientY - transform.y,
      }
    } else {
      setIsDragging(false)
    }
  }

  return (
    <div className="w-full h-full bg-white sm:rounded-xl shadow-sm border-[var(--rm-border-subtle)] flex flex-col relative z-10 overflow-hidden">
      <div className="flex justify-between items-center p-3 border-b bg-[var(--rm-surface-subtle)] relative z-20 shrink-0">
        <span className="text-sm font-bold text-[var(--rm-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Image aria-hidden="true" className="h-4 w-4" />
            画像プレビュー
          </span>
        </span>
        <span className="text-xs font-bold text-[var(--rm-text-secondary)] bg-white px-2 py-1 rounded border shadow-sm">
          {Math.round(transform.scale * 100)}%
        </span>
      </div>

      <div
        ref={containerRef}
        className={`relative flex-1 overflow-hidden bg-[var(--rm-surface-muted)] touch-none cursor-${isDragging ? 'grabbing' : 'grab'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          ref={contentRef}
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: '0 0',
          }}
          className="absolute top-0 left-0 flex w-full flex-col items-center p-4 gap-4 origin-top-left"
        >
          {urls.map((url, index) => (
            <img
              key={index}
              src={url}
              alt={`receipt preview ${index + 1}`}
              className="max-w-full h-auto object-contain shadow-sm pointer-events-none"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
