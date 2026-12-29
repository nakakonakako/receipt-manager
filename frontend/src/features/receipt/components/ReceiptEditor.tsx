import { Lock, Plus, X } from 'lucide-react'
import React, { useState } from 'react'
import {
  type Receipt,
  type ReceiptItem,
  type ReceiptEditorProps,
  type EditingItem,
} from '../types'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DateInput } from '@/components/ui/DateInput'
import { NumberInput } from '@/components/ui/NumberInput'
import { getReceiptAdjustment, getReceiptTotal, updateReceiptTotal } from '../utils/receiptTotal'
import { emptyLineItem, toSavedItem } from '../utils/receiptItems'
import { MAIN_CATEGORIES } from '../constants/categories'

function normalizeEditingItem(item: ReceiptItem): EditingItem {
  return {
    ...item,
    price: item.price,
    main_category: item.main_category ?? 'その他',
    sub_category: item.sub_category ?? 'その他',
    search_tags: item.search_tags ?? [],
  }
}

export const ReceiptEditor: React.FC<ReceiptEditorProps> = ({
  initialData,
  mode = 'ocr',
  embedded = false,
  cancelLabel = 'キャンセル',
  onSave,
  onCancel,
}) => {
  const [date, setDate] = useState(initialData.purchase_date || '')
  const [store, setStore] = useState(initialData.store_name || '')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [items, setItems] = useState<EditingItem[]>(() =>
    (initialData.items || []).map(normalizeEditingItem)
  )
  const [paymentMethod, setPaymentMethod] = useState(
    initialData.payment_method || 'unknown'
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  // Manual mode stores only the adjustment; OCR mode stores the extracted total.
  const [amount, setAmount] = useState(mode === 'manual' ? 0 : initialData.total_amount || 0)

  const itemsSum = items.reduce((sum, item) => sum + Number(item.price || 0), 0)
  const totalAmount = getReceiptTotal(mode, itemsSum, amount)
  const adjustmentAmount = getReceiptAdjustment(mode, itemsSum, amount)

  const handleItemChange = (
    index: number,
    field: 'item_name' | 'price' | 'main_category',
    value: string | number
  ) => {
    const newItems = [...items]
    if (field === 'price') {
      const newValue = value === '' || value === '-' ? '' : Number(value)
      newItems[index] = { ...newItems[index], price: newValue }
    } else {
      newItems[index] = { ...newItems[index], [field]: value as string }
    }
    setItems(newItems)
  }

  const handleDeleteItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index)
    setItems(newItems)
  }

  const handleAddItem = () => {
    setItems([...items, emptyLineItem()])
  }

  const handleSaveClick = async () => {
    const error = !store.trim()
      ? '店舗名を入力してください。'
      : items.length === 0
        ? '購入品目を1つ以上追加してください。'
        : items.some((item) => !item.item_name.trim())
          ? '商品名が空欄の品目があります。入力するか削除してください。'
          : null
    setValidationError(error)
    if (error) return

    const newItems = items.map(toSavedItem)

    const savedData: Receipt = {
      purchase_date: date,
      store_name: store,
      items: newItems,
      total_amount: totalAmount,
      payment_method: paymentMethod || '',
    }

    setIsSubmitting(true)
    try {
      await onSave(savedData)
    } finally {
      setIsSubmitting(false)
    }
  }

  const fieldLabel = 'mb-1 block text-sm font-semibold text-[var(--rm-text-secondary)]'
  // スマホは商品名を1行目、分類・金額・削除を2行目に置く
  const itemGrid =
    'grid grid-cols-[minmax(0,1fr)_7rem_2.75rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_8.5rem_7rem_2.75rem]'

  return (
    <div className={embedded ? 'flex w-full flex-1 flex-col' : 'rm-card w-full p-4 sm:p-6'}>
      {!embedded && (
        <div className="mb-6 border-b border-[var(--rm-border-subtle)] pb-3">
          <h2 className="text-xl font-bold text-[var(--rm-text-primary)]">
            {mode === 'manual' ? 'レシート内容の入力' : 'レシート内容の確認・修正'}
          </h2>
        </div>
      )}

      <div className="w-full max-w-3xl">
        {/* 日付と支払い方法は内容の長さが決まっているので、必要な幅だけにする */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <label className="w-[10.5rem] sm:w-44">
            <span className={fieldLabel}>購入日</span>
            <DateInput value={date} onChange={(e) => setDate(e.target.value)} className="w-full" />
          </label>
          <label className="w-36">
            <span className={fieldLabel}>支払い方法</span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="rm-field h-11 w-full px-3 sm:h-10"
            >
              <option value="unknown">不明</option>
              <option value="cash">現金</option>
              <option value="cashless">キャッシュレス</option>
            </select>
          </label>
          <label className="min-w-0 flex-1 basis-full sm:basis-56">
            <span className={fieldLabel}>
              店舗名 <span className="ml-1 text-xs text-[var(--rm-danger)]">必須</span>
            </span>
            <Input value={store} onChange={(e) => setStore(e.target.value)} placeholder="例: スーパーABC" className="w-full" />
          </label>
        </div>

        <section aria-labelledby="receipt-items-title" className="mt-6 mb-8">
          <h3 id="receipt-items-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
            品目
          </h3>
          <div aria-hidden="true" className={`${itemGrid} mt-2 hidden text-xs text-[var(--rm-text-muted)] sm:grid`}>
            <span>商品名</span>
            <span>分類</span>
            <span className="text-right">金額</span>
            <span />
          </div>
          <ul className="mt-1 divide-y divide-[var(--rm-border-subtle)] border-y border-[var(--rm-border-subtle)]">
            {items.map((item, index) => (
              <li key={index} className={`${itemGrid} py-2`}>
                <Input
                  value={item.item_name}
                  onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                  placeholder="商品名"
                  aria-label={`${index + 1}行目の商品名`}
                  className="col-span-3 w-full sm:col-span-1"
                />
                <select
                  value={item.main_category ?? 'その他'}
                  onChange={(e) => handleItemChange(index, 'main_category', e.target.value)}
                  aria-label={`${index + 1}行目の分類`}
                  className="rm-field h-11 w-full min-w-0 px-2 text-sm sm:h-10"
                >
                  {MAIN_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <NumberInput
                  value={item.price}
                  onChange={(value) => handleItemChange(index, 'price', value)}
                  placeholder="0"
                  aria-label={`${index + 1}行目の金額`}
                  className="w-full text-right"
                />
                <button
                  type="button"
                  onClick={() => handleDeleteItem(index)}
                  aria-label={`${index + 1}行目を削除`}
                  className="flex h-11 w-11 items-center justify-center rounded-md text-[var(--rm-text-muted)] hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:h-10 sm:w-10"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </li>
            ))}
            {adjustmentAmount !== 0 && (
              <li className="flex items-center justify-between gap-3 py-2.5 text-sm text-[var(--rm-text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock aria-hidden="true" className="h-4 w-4" />
                  消費税・調整額
                </span>
                <span className={`rm-amount font-semibold sm:mr-[3.25rem] ${adjustmentAmount < 0 ? 'text-[var(--rm-danger)]' : ''}`}>
                  {adjustmentAmount > 0 ? '+' : ''}
                  {adjustmentAmount.toLocaleString()}
                </span>
              </li>
            )}
            {items.length === 0 && (
              <li className="py-4 text-center text-sm text-[var(--rm-text-muted)]">品目がありません</li>
            )}
          </ul>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <Button variant="icon" onClick={handleAddItem} className="px-3">
              <Plus aria-hidden="true" className="h-4 w-4" />
              品目を追加
            </Button>
            <label className="flex items-center gap-2 sm:mr-[3.25rem]">
              <span className="text-sm font-semibold text-[var(--rm-text-secondary)]">合計</span>
              <NumberInput
                value={totalAmount}
                onChange={(val) =>
                  setAmount(updateReceiptTotal(mode, itemsSum, val === '' || val === '-' ? 0 : Number(val)))
                }
                className="h-10 w-32 text-right text-lg font-bold"
              />
            </label>
          </div>
        </section>
      </div>

      {validationError && (
        <p role="alert" className="mt-6 rounded-md border border-[var(--rm-danger-border)] bg-[var(--rm-danger-subtle)] px-3 py-2 text-sm font-semibold text-[var(--rm-danger)]">
          {validationError}
        </p>
      )}
      <div
        className={
          embedded
            ? 'sticky bottom-0 -mx-4 mt-auto flex justify-end gap-3 border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:-mx-6 sm:px-6'
            : 'mt-8 flex justify-end gap-3 border-t border-[var(--rm-border-subtle)] pt-4'
        }
      >
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          {cancelLabel}
        </Button>
        <Button
          variant="primary"
          onClick={handleSaveClick}
          disabled={isSubmitting}
          className={isSubmitting ? 'opacity-75 cursor-wait' : ''}
        >
          {isSubmitting ? '保存中...' : '保存する'}
        </Button>
      </div>
    </div>
  )
}
