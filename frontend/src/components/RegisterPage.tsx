import { X } from 'lucide-react'
import { useState } from 'react'
import { ReceiptUploader } from '@/features/receipt/components/ReceiptUploader'
import { ManualRegister } from '@/features/receipt/components/ManualRegister'
import {
  CsvFilePicker,
  CsvPresetManager,
  CsvWorkspace,
} from '@/features/csv/components/CsvUploader'
import { useCsvUploader } from '@/features/csv/hooks/useCsvUploader'

type RegisterTab = 'receipt' | 'manual' | 'csv'

const TABS: { key: RegisterTab; label: string }[] = [
  { key: 'receipt', label: '撮影・画像' },
  { key: 'manual', label: '手動入力' },
  { key: 'csv', label: 'CSV' },
]

/**
 * 登録画面。レシート・手動入力・CSVをタブで分ける。
 * どのタブも表示したまま隠すだけなので、切り替えても途中の作業は残る。
 */
export const RegisterPage = () => {
  const [tab, setTab] = useState<RegisterTab>('receipt')
  const [receiptStatus, setReceiptStatus] = useState({ pending: 0, total: 0 })
  const pendingReceipts = receiptStatus.pending
  const csv = useCsvUploader()
  const isCsvActive = csv.csvText !== ''
  const activeIndex = TABS.findIndex((t) => t.key === tab)

  const badge = (key: RegisterTab) => {
    if (key === 'receipt' && pendingReceipts > 0) return `${pendingReceipts}`
    if (key === 'csv' && isCsvActive) return '取り込み中'
    return null
  }
  const panel = (key: RegisterTab) => (tab === key ? 'flex' : 'hidden')

  // カードの幅は中身に合わせる。広い一覧や表を出すときだけ横幅と高さいっぱいに使う
  const isWideWork = (tab === 'receipt' && receiptStatus.total > 0) || (tab === 'csv' && isCsvActive)
  const cardSize = isWideWork
    ? 'max-w-[75rem] lg:flex-1'
    : tab === 'manual'
      ? 'max-w-3xl'
      : 'max-w-xl'

  return (
    <div className="flex min-w-0 flex-col items-center gap-4 lg:h-[calc(100dvh-3rem)]">
      <div
        role="tablist"
        aria-label="登録のしかた"
        className="relative grid w-full shrink-0 grid-cols-3 rounded-xl border border-[var(--rm-border)] bg-[var(--rm-surface-muted)] p-1 sm:max-w-md"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-[var(--rm-surface)] shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`relative flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
              tab === key ? 'text-[var(--rm-primary)]' : 'text-[var(--rm-text-secondary)] hover:text-[var(--rm-text-primary)]'
            }`}
          >
            {label}
            {badge(key) && (
              <span className="rm-amount rounded-full bg-[var(--rm-primary)] px-1.5 text-xs leading-5 text-white">
                {badge(key)}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className={`rm-card flex min-h-0 w-full min-w-0 flex-col overflow-hidden ${cardSize}`}>
        <div role="tabpanel" aria-label="撮影・画像" className={`${panel('receipt')} min-h-0 flex-1 flex-col`}>
          <ReceiptUploader onStatusChange={setReceiptStatus} />
        </div>

        <div role="tabpanel" aria-label="手動入力" className={`${panel('manual')} min-h-0 flex-1 flex-col overflow-y-auto`}>
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-4 sm:px-6 sm:pt-6">
            <ManualRegister showIntro={false} />
          </div>
        </div>

        <div role="tabpanel" aria-label="CSV" className={`${panel('csv')} min-h-0 flex-1 flex-col`}>
          {isCsvActive ? (
            <>
              <div className="flex min-h-14 shrink-0 items-center gap-3 border-b border-[var(--rm-border-subtle)] px-4 sm:px-6">
                <h2 className="min-w-0 flex-1 text-lg font-bold text-[var(--rm-text-primary)]">CSVの取り込み</h2>
                <button
                  type="button"
                  onClick={csv.handleReset}
                  aria-label="CSVの取り込みをやめる"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-4 sm:px-6 sm:pt-6">
                  <CsvWorkspace csv={csv} />
                </div>
              </div>
            </>
          ) : (
            <div className="flex min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
              <div className="my-auto w-full space-y-6">
                <CsvFilePicker csv={csv} />
                <CsvPresetManager csv={csv} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
