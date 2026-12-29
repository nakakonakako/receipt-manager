import { ChevronLeft, ListChecks, PencilLine, X } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { ReceiptUploader } from '@/features/receipt/components/ReceiptUploader'
import { ManualRegister } from '@/features/receipt/components/ManualRegister'
import {
  CsvFilePicker,
  CsvPresetManager,
  CsvWorkspace,
} from '@/features/csv/components/CsvUploader'
import { useCsvUploader } from '@/features/csv/hooks/useCsvUploader'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface FlowHeaderProps {
  title: string
  onBack: () => void
  backLabel: string
  icon: 'back' | 'close'
}

/** 手動入力・CSVの取り込み中の見出し。戻ると開始画面に戻る */
const FlowHeader: React.FC<FlowHeaderProps> = ({ title, onBack, backLabel, icon }) => (
  <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-[var(--rm-border-subtle)] px-2 sm:px-4">
    {icon === 'back' && (
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
      >
        <ChevronLeft aria-hidden="true" className="h-5 w-5" />
      </button>
    )}
    <h2 className={`min-w-0 flex-1 text-lg font-bold text-[var(--rm-text-primary)] ${icon === 'close' ? 'pl-2' : ''}`}>
      {title}
    </h2>
    {icon === 'close' && (
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
      >
        <X aria-hidden="true" className="h-5 w-5" />
      </button>
    )}
  </div>
)

/** 保存済みの抽出ルールの管理（開始画面から開く） */
const PresetsDialog: React.FC<{ csv: ReturnType<typeof useCsvUploader>; onClose: () => void }> = ({ csv, onClose }) => {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--rm-scrim)] p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="保存済みの抽出ルール"
        className="rm-pop relative max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-[var(--rm-radius-panel)] border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] p-5 shadow-[var(--rm-shadow-popover)]"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
        <CsvPresetManager csv={csv} />
      </div>
    </div>
  )
}

/**
 * 登録画面。開始画面で登録の方法（撮影・画像選択／手動入力／CSV）を選び、
 * 選んだ作業の画面に移る。作業を終えるか戻ると開始画面に戻る。
 */
export const RegisterPage = () => {
  const csv = useCsvUploader()
  const [isManual, setIsManual] = useState(false)
  const [isPresetsOpen, setIsPresetsOpen] = useState(false)
  const [receiptTotal, setReceiptTotal] = useState(0)

  const isWide = useMediaQuery('(min-width: 1024px)')

  const flow = csv.csvText !== '' ? 'csv' : receiptTotal > 0 ? 'receipt' : isManual ? 'manual' : 'start'
  // PCの手動入力は、開始画面を左に残したまま右側に開く。スマホは画面を切り替える
  const isManualBeside = isWide && flow === 'manual'
  // カードの幅は中身に合わせる。一覧や表を並べる作業だけ横幅と高さいっぱいに使う
  const cardSize =
    flow === 'receipt' || flow === 'csv'
      ? 'max-w-[75rem] lg:flex-1'
      : flow === 'manual'
        ? isWide
          ? 'max-w-[72rem]'
          : 'max-w-3xl'
        : 'max-w-xl'

  const otherActions = (
    <div className="space-y-3 border-t border-[var(--rm-border-subtle)] pt-5">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setIsManual(true)}
          aria-pressed={isManual}
          className={`flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
            isManual
              ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)] text-[var(--rm-primary)]'
              : 'border-[var(--rm-border)] bg-[var(--rm-surface)] text-[var(--rm-text-primary)] hover:bg-[var(--rm-surface-subtle)]'
          }`}
        >
          <PencilLine aria-hidden="true" className="h-5 w-5 text-[var(--rm-text-secondary)]" />
          手動で入力
        </button>
        <CsvFilePicker csv={csv} />
      </div>
      {csv.presets.length > 0 && (
        <button
          type="button"
          onClick={() => setIsPresetsOpen(true)}
          className="mx-auto flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-[var(--rm-text-secondary)] hover:text-[var(--rm-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <ListChecks aria-hidden="true" className="h-4 w-4" />
          保存済みの抽出ルール（{csv.presets.length}件）
        </button>
      )}
    </div>
  )

  return (
    <div className="flex min-w-0 flex-col items-center lg:h-[calc(100dvh-3rem)]">
      <div className={`rm-card flex min-h-0 w-full min-w-0 flex-col overflow-hidden ${cardSize}`}>
        {flow === 'csv' && (
          <>
            <FlowHeader title="CSVの取り込み" onBack={csv.handleReset} backLabel="CSVの取り込みをやめる" icon="close" />
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-4 sm:px-6 sm:pt-6">
                <CsvWorkspace csv={csv} />
              </div>
            </div>
          </>
        )}

        <div className={isManualBeside ? 'grid min-h-0 flex-1 grid-cols-[minmax(0,24rem)_minmax(0,1fr)]' : 'contents'}>
          {(flow === 'start' || flow === 'receipt' || isManualBeside) && (
            <div className={isManualBeside ? 'flex min-h-0 flex-col' : 'contents'}>
              <ReceiptUploader
                onStatusChange={({ total }) => {
                  setReceiptTotal(total)
                  // 撮影や画像選択を始めたら手動入力は閉じる（入力の途中は残る）
                  if (total > 0) setIsManual(false)
                }}
                otherActions={otherActions}
              />
            </div>
          )}

          {/* 入力の途中で閉じても内容が消えないよう、手動入力は隠すだけにする */}
          <div
            className={`${flow === 'manual' ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col ${
              isManualBeside ? 'border-l border-[var(--rm-border-subtle)]' : ''
            }`}
          >
            <FlowHeader
              title="手動で入力"
              onBack={() => setIsManual(false)}
              backLabel={isManualBeside ? '手動入力を閉じる' : '登録方法の選択に戻る'}
              icon={isManualBeside ? 'close' : 'back'}
            />
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div className="flex flex-1 flex-col px-4 pt-4 sm:px-6 sm:pt-6">
                <ManualRegister showIntro={false} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {isPresetsOpen && <PresetsDialog csv={csv} onClose={() => setIsPresetsOpen(false)} />}
    </div>
  )
}
