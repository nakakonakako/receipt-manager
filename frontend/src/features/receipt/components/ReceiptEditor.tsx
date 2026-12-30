import { CircleAlert, Lock, Plus, X } from 'lucide-react'
import React, { useState } from 'react'
import {
  type Receipt,
  type ReceiptItem,
  type ReceiptEditorProps,
  type EditingItem,
} from '../types'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { IncludeInTotalsSelect } from '@/components/IncludeInTotalsSelect'
import { DateInput } from '@/components/ui/DateInput'
import { NumberInput } from '@/components/ui/NumberInput'
import {
  getReceiptAdjustment,
  getReceiptTotal,
  getUnexplainedDifference,
  updateReceiptTotal,
} from '../utils/receiptTotal'
import { getPurchaseDateNotice } from '../utils/purchaseDate'
import { emptyLineItem, toSavedItem } from '../utils/receiptItems'
import { SearchTagsInput } from './SearchTagsInput'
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

/** 読み違いの可能性を知らせる。保存は止めない */
const EditorNotice: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="flex items-start gap-1.5 text-sm text-[var(--rm-warning)]">
    <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{children}</span>
  </p>
)

export const ReceiptEditor: React.FC<ReceiptEditorProps> = ({
  initialData,
  mode = 'ocr',
  embedded = false,
  cancelLabel = 'キャンセル',
  isSavedReceipt = false,
  onSave,
  onCancel,
}) => {
  const [date, setDate] = useState(initialData.purchase_date || '')
  const [store, setStore] = useState(initialData.store_name || '')
  // 入力の不備は、その欄のすぐ下に出す
  const [validationError, setValidationError] = useState<{ field: 'store' | 'items'; message: string } | null>(null)
  const [items, setItems] = useState<EditingItem[]>(() =>
    (initialData.items || []).map(normalizeEditingItem)
  )
  const [paymentMethod, setPaymentMethod] = useState(
    initialData.payment_method || 'unknown'
  )
  const [includeInTotals, setIncludeInTotals] = useState(initialData.include_in_totals ?? null)
  const [showDetails, setShowDetails] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  // Manual mode stores only the adjustment; OCR mode stores the extracted total.
  const [amount, setAmount] = useState(mode === 'manual' ? 0 : initialData.total_amount || 0)

  const itemsSum = items.reduce((sum, item) => sum + Number(item.price || 0), 0)
  const totalAmount = getReceiptTotal(mode, itemsSum, amount)
  const adjustmentAmount = getReceiptAdjustment(mode, itemsSum, amount)
  // tax_amount は読み取った直後だけある。手動入力と保存済みのレシートでは日付を疑わない
  const dateNotice = initialData.tax_amount === undefined ? null : getPurchaseDateNotice(date, new Date())
  const unexplainedDifference = getUnexplainedDifference(totalAmount, itemsSum, initialData.tax_amount)

  const handleItemChange = (
    index: number,
    field: 'item_name' | 'price' | 'main_category' | 'sub_category',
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

  const handleTagsChange = (index: number, tags: string[]) => {
    setItems(items.map((item, i) => (i === index ? { ...item, search_tags: tags } : item)))
  }

  const handleDeleteItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index)
    setItems(newItems)
  }

  const handleAddItem = () => {
    setItems([...items, emptyLineItem()])
    setValidationError((current) => (current?.field === 'items' ? null : current))
  }

  const handleSaveClick = async () => {
    const error = !store.trim()
      ? ({ field: 'store', message: '店舗名を入力してください' } as const)
      : items.length === 0 && !isSavedReceipt
        ? ({ field: 'items', message: '品目を1つ以上追加してください' } as const)
        : items.some((item) => !item.item_name.trim())
          ? ({ field: 'items', message: '商品名が空欄の品目があります。入力するか削除してください' } as const)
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
      ...(isSavedReceipt && { include_in_totals: includeInTotals }),
    }

    setIsSubmitting(true)
    try {
      await onSave(savedData)
    } finally {
      setIsSubmitting(false)
    }
  }

  const fieldLabel = 'mb-1 block text-sm font-semibold text-[var(--rm-text-secondary)]'
  // スマホは商品名を1行目、分類・金額を2行目に置く。
  // 削除ボタンは入力欄の列の外（右の余白）に出し、どの入力欄も右端をそろえる。
  // スマホの余白は狭くし、ボタンの残りはカードの内側の余白（px-4）に重ねる
  const itemGrid =
    'grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_8.5rem_7rem]'

  return (
    <div className={embedded ? 'flex w-full flex-1 flex-col' : 'rm-card w-full p-4 sm:p-6'}>
      {!embedded && (
        <div className="mb-6 border-b border-[var(--rm-border-subtle)] pb-3">
          <h2 className="text-xl font-bold text-[var(--rm-text-primary)]">
            {mode === 'manual' ? 'レシート内容の入力' : 'レシート内容の確認・修正'}
          </h2>
        </div>
      )}

      <div className="w-full max-w-3xl pr-7 sm:pr-11">
        {/* 日付と支払い方法は内容の長さが決まっているので、必要な幅だけにする。
            スマホでは日付を日付の長さに抑え、残りを支払い方法にして横に並べる */}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-4">
          <div className="flex gap-2 sm:contents">
            <label className="min-w-0 shrink grow-0 basis-[9.5rem] sm:w-44 sm:basis-auto">
              <span className={fieldLabel}>購入日</span>
              {/* 左は店舗名の欄と文字の位置をそろえる。375px未満では日付が切れないよう余白を減らす */}
              <DateInput
                wrapClassName="pl-2 pr-0 min-[375px]:pl-3 min-[375px]:pr-1 sm:px-3"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full"
              />
            </label>
            <label className="flex-[1_0_auto] sm:w-36 sm:flex-none">
              <span className={fieldLabel}>支払い方法</span>
              <select
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value)
                  // 自動の数え方は支払い方法で変わるので、選び直してもらう
                  setIncludeInTotals(null)
                }}
                className="rm-field h-11 w-full px-2 sm:h-10 sm:px-3"
              >
                <option value="unknown">不明</option>
                <option value="cash">現金</option>
                <option value="cashless">キャッシュレス</option>
              </select>
            </label>
          </div>
          <div role="status" className={dateNotice ? '-mt-1.5 sm:basis-full' : 'hidden'}>
            {dateNotice && <EditorNotice>{dateNotice}</EditorNotice>}
          </div>
          {isSavedReceipt && (
            <label className="w-36">
              <span className={fieldLabel}>集計</span>
              <IncludeInTotalsSelect value={includeInTotals} onChange={setIncludeInTotals} />
            </label>
          )}
          <label className="min-w-0 sm:flex-1 sm:basis-56">
            <span className={fieldLabel}>
              店舗名 <span className="ml-1 text-xs text-[var(--rm-danger)]">必須</span>
            </span>
            <Input
              value={store}
              onChange={(e) => {
                setStore(e.target.value)
                if (validationError?.field === 'store') setValidationError(null)
              }}
              placeholder="例: スーパーABC"
              aria-invalid={validationError?.field === 'store'}
              aria-describedby={validationError?.field === 'store' ? 'receipt-store-error' : undefined}
              className={`w-full ${validationError?.field === 'store' ? '!border-[var(--rm-danger)]' : ''}`}
            />
            {validationError?.field === 'store' && (
              <span id="receipt-store-error" role="alert" className="mt-1 block text-xs font-semibold text-[var(--rm-danger)]">
                {validationError.message}
              </span>
            )}
          </label>
        </div>

        <section aria-labelledby="receipt-items-title" className="mt-6 mb-8">
          <div className="flex items-center justify-between gap-3">
            <h3 id="receipt-items-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
              品目
            </h3>
            {isSavedReceipt && items.length > 0 && (
              <button
                type="button"
                onClick={() => setShowDetails((shown) => !shown)}
                aria-expanded={showDetails}
                className="min-h-11 rounded-md text-sm text-[var(--rm-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:min-h-9"
              >
                {showDetails ? '小分類・検索タグを隠す' : '小分類・検索タグも直す'}
              </button>
            )}
          </div>
          {validationError?.field === 'items' && (
            <p role="alert" className="mt-1 text-xs font-semibold text-[var(--rm-danger)]">
              {validationError.message}
            </p>
          )}
          <div aria-hidden="true" className={`${itemGrid} mt-2 hidden text-xs text-[var(--rm-text-muted)] sm:grid`}>
            <span>商品名</span>
            <span>分類</span>
            <span className="text-right">金額</span>
          </div>
          {/* 1品目が2段になるとき（スマホ・小分類の表示中）は、段の間より品目の間を広く空けて区切りを見せる */}
          <ul
            className={`mt-1 divide-y divide-[var(--rm-border-field)] border-y border-[var(--rm-border-field)] ${
              showDetails ? '' : 'sm:divide-[var(--rm-border)] sm:border-[var(--rm-border)]'
            }`}
          >
            {items.map((item, index) => (
              <li key={index} className={`${itemGrid} relative py-3.5 ${showDetails ? '' : 'sm:py-2'}`}>
                <Input
                  value={item.item_name}
                  onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                  placeholder="商品名"
                  aria-label={`${index + 1}行目の商品名`}
                  className="col-span-2 w-full sm:col-span-1"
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
                  className="absolute -right-11 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-[var(--rm-text-muted)] hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
                {showDetails && (
                  <div className="col-span-full grid grid-cols-[7rem_minmax(0,1fr)] gap-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                    <Input
                      value={item.sub_category ?? ''}
                      onChange={(e) => handleItemChange(index, 'sub_category', e.target.value)}
                      placeholder="小分類"
                      aria-label={`${index + 1}行目の小分類`}
                      className="w-full"
                    />
                    <SearchTagsInput
                      tags={item.search_tags ?? []}
                      onChange={(tags) => handleTagsChange(index, tags)}
                      aria-label={`${index + 1}行目の検索タグ`}
                    />
                  </div>
                )}
              </li>
            ))}
            {adjustmentAmount !== 0 && (
              <li className="flex items-center justify-between gap-3 py-2.5 text-sm text-[var(--rm-text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock aria-hidden="true" className="h-4 w-4" />
                  消費税・調整額
                </span>
                <span className={`rm-amount font-semibold ${adjustmentAmount < 0 ? 'text-[var(--rm-danger)]' : ''}`}>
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
            <label className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[var(--rm-text-secondary)]">合計</span>
              <NumberInput
                value={totalAmount}
                onChange={(val) =>
                  setAmount(updateReceiptTotal(mode, itemsSum, val === '' || val === '-' ? 0 : Number(val)))
                }
                className="h-10 w-28 text-right text-lg font-bold sm:w-32"
              />
            </label>
          </div>
          <div role="status" className="mt-2 flex justify-end empty:hidden">
            {unexplainedDifference > 0 && (
              <EditorNotice>
                品目の合計がレシートと¥{unexplainedDifference.toLocaleString()}違います
              </EditorNotice>
            )}
          </div>
        </section>
      </div>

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
