import { X } from 'lucide-react'
import React, { useRef } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DateInput } from '@/components/ui/DateInput'
import { NumberInput } from '@/components/ui/NumberInput'
import { type CsvEditorTableProps } from '../types'

// 右端の余白は行の削除ボタンの分
const rowGrid =
  'grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-2 pr-9 min-[375px]:grid-cols-[minmax(0,1fr)_8rem] sm:grid-cols-[11rem_minmax(0,1fr)_8rem] sm:pl-3 sm:pr-14'

export const CsvEditorTable: React.FC<CsvEditorTableProps> = ({
  csvText,
  parsedData,
  onDataChange,
  onDeleteRow,
  isSaving,
  isWaiting,
  waitTime,
  progress,
  onReset,
  onSaveClick,
}) => {
  const listRef = useRef<HTMLUListElement>(null)

  // 日付が空の明細は保存できないので、送る前に止めてその行を見せる
  const handleSave = () => {
    const missingIndex = parsedData.findIndex((row) => !row.date)
    if (missingIndex === -1) {
      onSaveClick()
      return
    }
    toast.error('日付が空の明細があります。日付を入れるか、行を削除してください。')
    listRef.current?.children[missingIndex]?.scrollIntoView({ block: 'center' })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <p role="status" className="text-sm text-[var(--rm-text-secondary)]">
        <span className="font-bold text-[var(--rm-text-primary)]">{parsedData.length.toLocaleString()}件</span>
        を読み取りました
      </p>

      <details className="rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)]">
        <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-[var(--rm-text-secondary)]">
          元のファイル
        </summary>
        <pre className="max-h-48 overflow-auto border-t border-[var(--rm-border-subtle)] p-3 font-mono text-xs leading-5 text-[var(--rm-text-primary)]">
          {csvText}
        </pre>
      </details>

      {/* スマホは1件を2段（店名 / 日付と金額）にして、店名と金額が切れないようにする */}
      <div className="flex-1 lg:min-h-48 lg:overflow-y-auto lg:rounded-lg lg:border lg:border-[var(--rm-border-subtle)]">
        <div
          aria-hidden="true"
          className={`${rowGrid} sticky top-0 z-10 hidden bg-[var(--rm-surface-muted)] py-2.5 text-xs font-semibold text-[var(--rm-text-secondary)] sm:grid`}
        >
          <span>日付</span>
          <span>店名</span>
          <span className="text-right">金額</span>
        </div>
        <ul ref={listRef} className="divide-y divide-[var(--rm-border-field)] border-y border-[var(--rm-border-field)] sm:divide-[var(--rm-border-subtle)] sm:border-[var(--rm-border-subtle)] lg:border-y-0">
          {parsedData.map((row, i) => (
            <li key={i} className={`${rowGrid} relative py-3.5 sm:py-2`}>
              <DateInput
                aria-label={`${i + 1}行目の日付`}
                value={row.date}
                onChange={(e) => onDataChange(i, 'date', e.target.value)}
                wrapClassName={`pl-2 pr-0 min-[375px]:px-3 ${!row.date ? '!border-[var(--rm-danger)] !bg-[var(--rm-danger-subtle)]' : ''}`}
              />
              <Input
                aria-label={`${i + 1}行目の店名`}
                value={row.store}
                onChange={(e) => onDataChange(i, 'store', e.target.value)}
                className="order-first col-span-2 min-w-0 sm:order-none sm:col-span-1"
              />
              <NumberInput
                aria-label={`${i + 1}行目の金額`}
                value={row.price}
                onChange={(val) => onDataChange(i, 'price', val)}
                className="w-full min-w-0 !px-2 text-right min-[375px]:!px-3"
              />
              <button
                type="button"
                onClick={() => onDeleteRow(i)}
                aria-label={`${i + 1}行目を削除`}
                className="absolute -right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-[var(--rm-text-muted)] hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:right-1"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {isSaving && (
        <div
          className={`p-4 rounded border text-center font-bold ${
            isWaiting
              ? 'border-[var(--rm-warning-border)] bg-[var(--rm-warning-subtle)] text-[var(--rm-warning)]'
              : 'border-[var(--rm-primary-border)] bg-[var(--rm-primary-subtle)] text-[var(--rm-primary-strong)]'
          }`}
        >
          {isWaiting ? (
            <p className="animate-pulse">
              API制限に到達しました。安全に書き込むため {waitTime}{' '}
              秒待機しています...
            </p>
          ) : (
            <p>
              保存中... ({progress.current} / {progress.total} ヶ月分 完了)
            </p>
          )}
        </div>
      )}

      {/* スマホは main の下余白の分だけ下げ、ボタンの下に行が見えないようにする */}
      <div className="sticky -bottom-3 z-10 sm:-bottom-5 lg:bottom-0 -mx-4 flex justify-end gap-3 rounded-b-[var(--rm-radius-panel)] border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:-mx-6 sm:px-6">
        <Button variant="secondary" onClick={onReset} disabled={isSaving}>
          やり直す
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={isSaving}>
          {isSaving ? '保存しています…' : `${parsedData.length.toLocaleString()}件を保存する`}
        </Button>
      </div>
    </div>
  )
}
