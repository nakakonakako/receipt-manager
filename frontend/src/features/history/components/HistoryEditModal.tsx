import { X } from 'lucide-react'
import React from 'react'
import { NumberInput } from '@/components/ui/NumberInput'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { IncludeInTotalsSelect } from '@/components/IncludeInTotalsSelect'
import { DateInput } from '@/components/ui/DateInput'
import { ReceiptEditor } from '@/features/receipt/components/ReceiptEditor'
import type { Receipt } from '@/features/receipt/types'
import type {
  HistoryReceipt,
  HistoryCsvTransaction,
  HistoryEditModalProps,
} from '../types'

const toEditorReceipt = (receipt: HistoryReceipt): Receipt => ({
  purchase_date: receipt.date,
  store_name: receipt.store_name,
  items: receipt.receipt_items,
  total_amount: receipt.total_amount,
  payment_method: receipt.payment_method,
  include_in_totals: receipt.include_in_totals,
})

const toHistoryReceipt = (original: HistoryReceipt, edited: Receipt): HistoryReceipt => ({
  ...original,
  date: edited.purchase_date,
  store_name: edited.store_name,
  total_amount: edited.total_amount,
  payment_method: edited.payment_method,
  include_in_totals: edited.include_in_totals,
  // 保存時に品目は作り直されるので、行のIDは一覧の表示用に振り直す
  receipt_items: edited.items.map((item) => ({ ...item, id: crypto.randomUUID() })),
})

const fieldLabel = 'mb-1 block text-sm font-semibold text-[var(--rm-text-secondary)]'

/** 履歴の編集。レシートは登録画面と同じ入力欄（ReceiptEditor）を使う */
export const HistoryEditModal: React.FC<HistoryEditModalProps> = ({
  editTarget,
  editType,
  isSaving,
  setEditTarget,
  onClose,
  onSave,
}) => {
  const csvTarget =
    editType === 'csv' ? (editTarget as HistoryCsvTransaction) : null

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-[var(--rm-scrim)] backdrop-blur-sm sm:items-center sm:p-6 ${
        csvTarget ? 'items-center p-4' : ''
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-edit-title"
        className={`flex max-h-full w-full flex-col overflow-hidden bg-[var(--rm-surface)] shadow-[var(--rm-shadow-popover)] sm:rounded-[var(--rm-radius-panel)] ${
          csvTarget ? 'max-w-xl rounded-[var(--rm-radius-panel)]' : 'sm:max-w-3xl'
        }`}
      >
        <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-[var(--rm-border-subtle)] px-2 sm:px-4">
          <h3 id="history-edit-title" className="min-w-0 flex-1 pl-2 text-lg font-bold text-[var(--rm-text-primary)]">
            {csvTarget ? 'カード明細を編集' : 'レシートを編集'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="編集を閉じる"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {csvTarget ? (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3 overflow-y-auto px-4 py-4 sm:grid-cols-[11rem_7rem] sm:gap-x-4 sm:px-6 sm:py-6">
              <label>
                <span className={fieldLabel}>利用日</span>
                <DateInput
                  value={csvTarget.date}
                  onChange={(e) => setEditTarget({ ...csvTarget, date: e.target.value })}
                  className="w-full"
                />
              </label>
              <label>
                <span className={fieldLabel}>金額</span>
                <NumberInput
                  value={csvTarget.price}
                  onChange={(val) =>
                    setEditTarget({ ...csvTarget, price: val === '' || val === '-' ? 0 : Number(val) })
                  }
                  className="w-full text-right"
                />
              </label>
              <label className="col-span-full">
                <span className={fieldLabel}>支払い先</span>
                <Input
                  value={csvTarget.store}
                  onChange={(e) => setEditTarget({ ...csvTarget, store: e.target.value })}
                  className="w-full"
                />
              </label>
              <label className="col-span-full w-36">
                <span className={fieldLabel}>集計</span>
                <IncludeInTotalsSelect
                  value={csvTarget.include_in_totals ?? null}
                  onChange={(value) => setEditTarget({ ...csvTarget, include_in_totals: value })}
                />
              </label>
            </div>
            <div className="flex shrink-0 justify-end gap-3 border-t border-[var(--rm-border-subtle)] px-4 py-3 sm:px-6">
              <Button variant="secondary" onClick={onClose} disabled={isSaving}>
                キャンセル
              </Button>
              <Button variant="primary" onClick={() => onSave(csvTarget)} disabled={isSaving}>
                {isSaving ? '保存中...' : '保存する'}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4 sm:px-6 sm:pt-6">
            <ReceiptEditor
              key={editTarget.id}
              initialData={toEditorReceipt(editTarget as HistoryReceipt)}
              embedded
              isSavedReceipt
              onSave={(edited) => onSave(toHistoryReceipt(editTarget as HistoryReceipt, edited))}
              onCancel={onClose}
            />
          </div>
        )}
      </div>
    </div>
  )
}
