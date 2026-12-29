import React, { useEffect, useRef, useState } from 'react'

type CaptureInfo = {
  width: number
  height: number
  bytes: number
}

interface InPageCameraProps {
  isCombineMode: boolean
  pendingPreviewUrl: string | null
  onCapture: (file: File) => Promise<boolean>
  onRetake: () => void
  onFinish: () => void
}

const JPEG_QUALITY = 0.92

const describeCameraError = (error: unknown): string => {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError') {
    return 'カメラの使用が許可されていません。ブラウザの設定で許可してください。'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return '使用できるカメラが見つかりませんでした。'
  }
  if (name === 'NotReadableError') {
    return 'カメラがほかのアプリで使用中です。'
  }
  return 'カメラを起動できませんでした。'
}

/**
 * Copies the frame on screen at the moment of the tap. ImageCapture.takePhoto
 * is not used: it re-runs focus and exposure in photo mode and can return a
 * picture taken seconds after the tap.
 */
const grabVideoFrame = (video: HTMLVideoElement): Promise<Blob | null> => {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const context = canvas.getContext('2d')
  if (!context || canvas.width === 0 || canvas.height === 0) {
    return Promise.resolve(null)
  }
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  )
}

const readImageSize = async (
  blob: Blob
): Promise<{ width: number; height: number }> => {
  try {
    const bitmap = await createImageBitmap(blob)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return size
  } catch {
    return { width: 0, height: 0 }
  }
}

/**
 * Receipt camera that stays inside the page, so the tab is never sent to the
 * background between shots and analysis keeps running. Requires a secure
 * context (HTTPS or localhost).
 */
export const InPageCamera: React.FC<InPageCameraProps> = ({
  isCombineMode,
  pendingPreviewUrl,
  onCapture,
  onRetake,
  onFinish,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)
  const [lastInfo, setLastInfo] = useState<CaptureInfo | null>(null)
  const [confirmedCount, setConfirmedCount] = useState(0)
  const [flashKey, setFlashKey] = useState(0)

  useEffect(() => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(
        'このページではカメラを使えません。HTTPSのURLで開いてください。'
      )
      return
    }
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 3840 },
          height: { ideal: 2160 },
        },
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        void video.play().then(
          () => setIsReady(true),
          () => setError('カメラ映像を再生できませんでした。')
        )
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(describeCameraError(cause))
      })
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  const handleShutter = async () => {
    const video = videoRef.current
    if (!video || isCapturing) return
    setIsCapturing(true)
    setFlashKey((key) => key + 1)
    try {
      // The frame is drawn synchronously here; only JPEG encoding is async.
      const blob = await grabVideoFrame(video)
      if (!blob) {
        setError('撮影に失敗しました。もう一度お試しください。')
        return
      }
      const file = new File([blob], `camera-${Date.now()}.jpg`, {
        type: blob.type || 'image/jpeg',
      })
      const hadPendingShot = pendingPreviewUrl !== null
      if (await onCapture(file)) {
        if (hadPendingShot) setConfirmedCount((count) => count + 1)
        const size = await readImageSize(blob)
        setLastInfo({ ...size, bytes: blob.size })
      }
    } finally {
      setIsCapturing(false)
    }
  }

  const shotCount = confirmedCount + (pendingPreviewUrl ? 1 : 0)

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-sm">
        <span className="font-semibold">
          {isCombineMode ? '1件のレシートとして撮影中' : '撮るたびに読み取ります'}
        </span>
        <span>{shotCount}枚</span>
      </div>

      <div className="relative min-h-0 flex-1">
        <video
          ref={videoRef}
          className="h-full w-full object-contain"
          playsInline
          muted
        />
        {flashKey > 0 && (
          <div
            key={flashKey}
            aria-hidden="true"
            className="rm-camera-flash pointer-events-none absolute inset-0 bg-white"
          />
        )}
        {error && (
          <div className="absolute inset-x-4 top-4 rounded-md bg-[color-mix(in_srgb,var(--rm-danger)_90%,transparent)] p-3 text-sm">
            {error}
          </div>
        )}
        {import.meta.env.DEV && lastInfo && (
          <div className="absolute right-2 top-2 rounded bg-black/60 px-2 py-1 text-xs">
            {lastInfo.width}×{lastInfo.height}{' '}
            {(lastInfo.bytes / 1024 / 1024).toFixed(1)}MB
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <div className="flex h-14 items-center gap-3">
          {pendingPreviewUrl ? (
            <>
              <img
                src={pendingPreviewUrl}
                alt="直前に撮影した画像"
                className="h-14 w-10 shrink-0 rounded border border-white/40 object-cover"
              />
              <span className="min-w-0 flex-1 truncate text-xs text-white/70">
                次を撮るとこの画像を確定します
              </span>
              <button
                type="button"
                onClick={onRetake}
                className="min-h-11 shrink-0 rounded-md bg-white/15 px-4 text-sm font-semibold"
              >
                撮り直す
              </button>
            </>
          ) : (
            <span className="text-xs text-white/60">
              撮影した画像はここに表示されます
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 items-center">
          <div />
          <div className="flex justify-center">
            <button
              type="button"
              aria-label="撮影"
              onClick={() => void handleShutter()}
              disabled={!isReady || isCapturing || error !== null}
              className="h-18 w-18 rounded-full border-4 border-white bg-white/90 transition-transform active:scale-95 disabled:opacity-40"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onFinish}
              className="min-h-11 rounded-md bg-white px-5 text-sm font-semibold text-black"
            >
              終了
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
