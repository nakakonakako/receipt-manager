import { PencilLine, X } from 'lucide-react'
import React, { useState } from 'react'
import { ReceiptUploader } from '@/features/receipt/components/ReceiptUploader'
import { ManualRegister } from '@/features/receipt/components/ManualRegister'
import {
  CsvFilePicker,
  CsvPresetManager,
  CsvWorkspace,
} from '@/features/csv/components/CsvUploader'
import { useCsvUploader } from '@/features/csv/hooks/useCsvUploader'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface RegisterPanelProps {
  title: string
  description?: string
  onClose?: () => void
  closeLabel?: string
  children: React.ReactNode
}

/** PCでは右側、スマホでは全面に出す作業パネル（手動入力・CSVの取り込み） */
const RegisterPanel: React.FC<RegisterPanelProps> = ({ title, description, onClose, closeLabel, children }) => (
  <div className="flex h-full flex-col overflow-hidden bg-[var(--rm-surface)]">
    <div className="flex min-h-14 shrink-0 items-center gap-3 border-b border-[var(--rm-border-subtle)] px-4 py-3 sm:px-6 lg:min-h-[4.5rem]">
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-bold text-[var(--rm-text-primary)]">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-[var(--rm-text-muted)]">{description}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
    </div>
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4 sm:px-6 sm:pt-6">{children}</div>
  </div>
)

/**
 * 登録画面。レシートの撮影・画像、手動入力、CSVを1画面にまとめる。
 * PCは左に取り込み、右に作業パネル（確認中のレシート > CSVの取り込み > 手動入力）。
 * スマホは取り込みを縦に並べ、手動入力とCSVの取り込みは全面に開く。
 */
export const RegisterPage = () => {
  const csv = useCsvUploader()
  const isWide = useMediaQuery('(min-width: 1024px)')
  const [isManualOpen, setIsManualOpen] = useState(false)
  const isCsvActive = csv.csvText !== ''

  const manualPanel = (
    <RegisterPanel
      title="手動で入力"
      onClose={isWide ? undefined : () => setIsManualOpen(false)}
      closeLabel="手動入力を閉じる"
    >
      <ManualRegister showIntro={false} />
    </RegisterPanel>
  )

  const csvPanel = (
    <RegisterPanel
      title="CSVの取り込み"
      onClose={csv.handleReset}
      closeLabel="CSVの取り込みをやめる"
    >
      <CsvWorkspace csv={csv} />
    </RegisterPanel>
  )

  const extraInputs = (
    <>
      {!isWide && (
        <button
          type="button"
          onClick={() => setIsManualOpen(true)}
          className="-mt-3 flex min-h-14 w-full items-center gap-3 rounded-xl border border-[var(--rm-border)] bg-[var(--rm-surface)] p-4 text-left font-semibold text-[var(--rm-text-primary)] transition-colors hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <PencilLine aria-hidden="true" className="h-6 w-6 shrink-0 text-[var(--rm-text-secondary)]" strokeWidth={1.75} />
          手動で入力
        </button>
      )}
      <section aria-labelledby="register-csv-title" className="space-y-4 border-t border-[var(--rm-border-subtle)] pt-6">
        <h2 id="register-csv-title" className="text-lg font-bold text-[var(--rm-text-primary)]">
          CSV
        </h2>
        <CsvFilePicker csv={csv} />
        <CsvPresetManager csv={csv} />
      </section>
    </>
  )

  const mobileSheet = isCsvActive ? csvPanel : isManualOpen ? manualPanel : null

  return (
    <div className="rm-card min-w-0 overflow-hidden p-3 sm:p-5 lg:mx-auto lg:max-w-[75rem] lg:p-0">
      <ReceiptUploader extraInputs={extraInputs} sidePanel={isCsvActive ? csvPanel : manualPanel} />
      {!isWide && mobileSheet && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[var(--rm-surface)] pb-[env(safe-area-inset-bottom)]">
          {mobileSheet}
        </div>
      )}
    </div>
  )
}
