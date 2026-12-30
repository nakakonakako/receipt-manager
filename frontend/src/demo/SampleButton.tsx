import { ScanText } from 'lucide-react'
import React, { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'

interface SampleButtonProps {
  label: string
  note: string
  createFile: () => Promise<File>
  onFile: (file: File) => void | Promise<void>
}

/** デモで、撮影やファイル選択の代わりに置くボタン。押すと用意した見本を読み込む */
export const SampleButton: React.FC<SampleButtonProps> = ({ label, note, createFile, onFile }) => {
  const [isLoading, setIsLoading] = useState(false)

  const load = async () => {
    setIsLoading(true)
    try {
      await onFile(await createFile())
    } catch {
      toast.error('見本を読み込めませんでした。もう一度お試しください。')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div>
      <Button onClick={() => void load()} disabled={isLoading} className="min-h-12 w-full sm:min-h-12">
        <ScanText aria-hidden="true" className="h-5 w-5" />
        {label}
      </Button>
      <p className="mt-2 text-center text-sm text-[var(--rm-text-secondary)]">{note}</p>
    </div>
  )
}
