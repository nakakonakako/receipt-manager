import { ChevronDown, X } from 'lucide-react'
import React, { useState } from 'react'
import { NumberInput } from '@/components/ui/NumberInput'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { MAIN_CATEGORIES } from '@/features/receipt/constants/categories'
import {
  formatSearchTagsForInput,
  parseCommaSeparatedTags,
} from '@/features/receipt/utils/searchTags'
import type { HistoryReceipt, HistoryReceiptItem } from '../types'

interface HistoryReceiptItemsProps {
  receiptTarget: HistoryReceipt
  setEditTarget: (target: HistoryReceipt) => void
}

export const HistoryReceiptItems: React.FC<HistoryReceiptItemsProps> = ({
  receiptTarget,
  setEditTarget,
}) => {
  const [openDetailIndexes, setOpenDetailIndexes] = useState<
    Record<number, boolean>
  >({})

  const toggleDetails = (index: number) =>
    setOpenDetailIndexes((prev) => ({ ...prev, [index]: !prev[index] }))

  const itemsSum = receiptTarget.receipt_items.reduce(
    (sum, item) => sum + Number(item.price || 0),
    0
  )
  const finalTotal = receiptTarget.total_amount || 0
  const adjustmentAmount = finalTotal > 0 ? finalTotal - itemsSum : 0

  const handleItemChange = <K extends keyof HistoryReceiptItem>(
    index: number,
    field: K,
    value: HistoryReceiptItem[K]
  ) => {
    const newItems = [...receiptTarget.receipt_items]
    newItems[index] = { ...newItems[index], [field]: value }
    setEditTarget({ ...receiptTarget, receipt_items: newItems })
  }

  const handleSearchTagsChange = (index: number, raw: string) => {
    const newItems = [...receiptTarget.receipt_items]
    newItems[index] = {
      ...newItems[index],
      search_tags: parseCommaSeparatedTags(raw),
    }
    setEditTarget({ ...receiptTarget, receipt_items: newItems })
  }

  const handleDeleteItem = (index: number) => {
    const newItems = receiptTarget.receipt_items.filter((_, i) => i !== index)
    setEditTarget({ ...receiptTarget, receipt_items: newItems })
  }

  const handleAddItem = () => {
    setEditTarget({
      ...receiptTarget,
      receipt_items: [
        ...receiptTarget.receipt_items,
        {
          id: '',
          item_name: '',
          price: 0,
          main_category: '食費',
          sub_category: 'その他',
          search_tags: [],
        },
      ],
    })
  }

  return (
    <div>
      <div className="flex flex-wrap justify-between items-end gap-2 mb-4 border-b border-[var(--rm-border-subtle)] pb-2">
        <div>
          <h3 className="font-semibold text-[var(--rm-text-primary)]">
            購入品目
          </h3>
          <p className="text-[10px] text-[var(--rm-text-muted)] font-medium mt-0.5">
            大/小分類・検索タグを修正できます。
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-semibold text-[var(--rm-text-secondary)] whitespace-nowrap">
            合計金額
          </span>
          <NumberInput
            value={receiptTarget.total_amount}
            onChange={(val) =>
              setEditTarget({
                ...receiptTarget,
                total_amount: val === '' || val === '-' ? 0 : Number(val),
              })
            }
            maxLength={7}
            className="w-[6.75rem] text-right font-bold text-lg tabular-nums !py-1.5 !px-2 h-9 bg-[var(--rm-surface-subtle)] focus:bg-[var(--rm-surface)]"
          />
          <span className="text-xs font-bold text-[var(--rm-text-muted)]">
            円
          </span>
        </div>
      </div>

      <div className="hidden md:block overflow-x-auto border border-[var(--rm-border)] rounded-[var(--rm-radius-card)] shadow-sm mb-4">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[var(--rm-surface-subtle)]">
            <tr>
              <th className="p-3 text-xs font-bold text-[var(--rm-text-secondary)] border-b min-w-[220px]">
                商品名 <span className="text-[var(--rm-danger)]">*</span>
              </th>
              <th className="p-3 text-xs font-bold text-[var(--rm-text-secondary)] border-b min-w-[120px]">
                大分類
              </th>
              <th className="p-3 text-xs font-bold text-[var(--rm-text-secondary)] border-b min-w-[110px]">
                小分類
              </th>
              <th className="p-3 text-xs font-bold text-[var(--rm-text-secondary)] border-b min-w-[220px]">
                検索タグ
              </th>
              <th className="p-3 text-xs font-bold text-[var(--rm-text-secondary)] border-b w-[120px] text-right">
                金額
              </th>
              <th className="p-3 text-xs font-bold text-[var(--rm-text-secondary)] border-b w-[72px] text-center">
                削除
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rm-border-subtle)] bg-[var(--rm-surface)]">
            {receiptTarget.receipt_items.map((item, index) => (
              <tr
                key={item.id || `line-${index}`}
                className="hover:bg-[var(--rm-surface-subtle)]"
              >
                <td className="p-2">
                  <Input
                    value={item.item_name}
                    onChange={(e) =>
                      handleItemChange(index, 'item_name', e.target.value)
                    }
                    placeholder="商品名"
                    className="w-full border-[var(--rm-border)]"
                  />
                </td>
                <td className="p-2">
                  <select
                    value={item.main_category ?? 'その他'}
                    onChange={(e) =>
                      handleItemChange(index, 'main_category', e.target.value)
                    }
                    className="rm-field h-10 w-full px-2 text-sm"
                  >
                    {MAIN_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2">
                  <Input
                    value={item.sub_category ?? ''}
                    onChange={(e) =>
                      handleItemChange(index, 'sub_category', e.target.value)
                    }
                    placeholder="小分類"
                    className="w-full border-[var(--rm-border)]"
                  />
                </td>
                <td className="p-2">
                  <Input
                    value={formatSearchTagsForInput(item.search_tags)}
                    onChange={(e) =>
                      handleSearchTagsChange(index, e.target.value)
                    }
                    placeholder="ねぎ, 青ねぎ"
                    className="w-full border-[var(--rm-border)]"
                  />
                </td>
                <td className="p-2">
                  <NumberInput
                    value={item.price}
                    onChange={(val) =>
                      handleItemChange(
                        index,
                        'price',
                        val === '' || val === '-' ? 0 : Number(val)
                      )
                    }
                    maxLength={7}
                    className="w-full text-right font-bold tabular-nums border-[var(--rm-border)]"
                    placeholder="0"
                  />
                </td>
                <td className="p-2 text-center">
                  <Button
                    variant="danger"
                    onClick={() => handleDeleteItem(index)}
                    className="px-2.5 py-1 text-xs font-bold !bg-[var(--rm-surface)] !text-[var(--rm-danger)] border border-[var(--rm-danger-border)] hover:!bg-[var(--rm-danger-subtle)]"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}

            {adjustmentAmount !== 0 && (
              <tr className="bg-[var(--rm-surface-subtle)]">
                <td
                  colSpan={4}
                  className="p-2 text-sm font-bold text-[var(--rm-text-muted)] pl-4"
                >
                  自動調整額
                </td>
                <td
                  className={`p-2 text-right font-bold pr-4 tabular-nums ${
                    adjustmentAmount < 0
                      ? 'text-[var(--rm-danger)]'
                      : 'text-[var(--rm-text-secondary)]'
                  }`}
                >
                  {adjustmentAmount > 0 ? '+' : ''}
                  {adjustmentAmount.toLocaleString()} 円
                </td>
                <td className="p-2"></td>
              </tr>
            )}
          </tbody>
        </table>

        {receiptTarget.receipt_items.length === 0 && (
          <div className="text-center py-6 text-[var(--rm-text-muted)] text-sm font-bold">
            購入品目がありません。下のボタンから追加してください。
          </div>
        )}
      </div>

      <div className="block md:hidden space-y-2.5 mb-4">
        {receiptTarget.receipt_items.map((item, index) => {
          const isDetailOpen = openDetailIndexes[index] ?? false
          return (
            <div
              key={item.id || `m-line-${index}`}
              className="bg-[var(--rm-surface)] border border-[var(--rm-border-subtle)] rounded-[var(--rm-radius-card)] p-3 shadow-sm"
            >
              <div className="flex justify-between items-center mb-2 border-b border-[var(--rm-border-subtle)] pb-2">
                <label className="block text-sm font-bold text-[var(--rm-text-secondary)]">
                  商品名 <span className="text-[var(--rm-danger)]">*</span>
                </label>
                <Button
                  variant="danger"
                  onClick={() => handleDeleteItem(index)}
                  className="px-2.5 py-1 text-xs font-bold shadow-sm flex items-center gap-1 !bg-[var(--rm-surface)] !text-[var(--rm-danger)] border border-[var(--rm-danger-border)] hover:!bg-[var(--rm-danger-subtle)]"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                  削除
                </Button>
              </div>

              <div className="mb-2.5">
                <Input
                  value={item.item_name}
                  onChange={(e) =>
                    handleItemChange(index, 'item_name', e.target.value)
                  }
                  placeholder="商品名"
                  className="w-full text-base py-1.5 border-[var(--rm-border)]"
                />
              </div>

              <div className="flex justify-between items-center bg-[var(--rm-surface-subtle)] p-2 rounded-[var(--rm-radius-card)] border border-[var(--rm-border)]">
                <label className="text-sm font-bold text-[var(--rm-text-secondary)] pl-1">
                  金額
                </label>
                <NumberInput
                  value={item.price}
                  onChange={(val) =>
                    handleItemChange(
                      index,
                      'price',
                      val === '' || val === '-' ? 0 : Number(val)
                    )
                  }
                  maxLength={7}
                  className="w-28 text-right text-base py-1.5 font-bold tabular-nums border-[var(--rm-border)] bg-[var(--rm-surface)] shadow-sm"
                  placeholder="0"
                />
              </div>

              <button
                type="button"
                onClick={() => toggleDetails(index)}
                className="mt-2 w-full min-h-11 flex items-center justify-center gap-1 text-xs font-semibold text-[var(--rm-text-secondary)] bg-[var(--rm-surface-subtle)] border border-[var(--rm-border)] rounded-md py-1.5 hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
              >
                分類・検索タグを{isDetailOpen ? '閉じる' : '編集'}
                <span
                  className={`transition-transform duration-200 ${
                    isDetailOpen ? 'rotate-180' : ''
                  }`}
                >
                  <ChevronDown aria-hidden="true" className="h-4 w-4" />
                </span>
              </button>

              {isDetailOpen && (
                <div className="mt-2 space-y-2.5 border-t border-[var(--rm-border-subtle)] pt-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[var(--rm-text-muted)] mb-1">
                      大分類
                    </label>
                    <select
                      value={item.main_category ?? 'その他'}
                      onChange={(e) =>
                        handleItemChange(index, 'main_category', e.target.value)
                      }
                      className="rm-field h-10 w-full px-2 text-sm"
                    >
                      {MAIN_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--rm-text-muted)] mb-1">
                      小分類
                    </label>
                    <Input
                      value={item.sub_category ?? ''}
                      onChange={(e) =>
                        handleItemChange(index, 'sub_category', e.target.value)
                      }
                      placeholder="小分類"
                      className="w-full border-[var(--rm-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--rm-text-muted)] mb-1">
                      検索タグ
                    </label>
                    <Input
                      value={formatSearchTagsForInput(item.search_tags)}
                      onChange={(e) =>
                        handleSearchTagsChange(index, e.target.value)
                      }
                      placeholder="ねぎ, 青ねぎ"
                      className="w-full border-[var(--rm-border)]"
                    />
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {adjustmentAmount !== 0 && (
          <div className="bg-[var(--rm-primary-subtle)] border border-[var(--rm-primary-border)] rounded-[var(--rm-radius-card)] p-3 flex justify-between items-center">
            <span className="text-sm font-semibold text-[var(--rm-primary)]">
              消費税・調整額
            </span>
            <span
              className={`text-base font-bold pr-1 tabular-nums ${
                adjustmentAmount < 0
                  ? 'text-[var(--rm-danger)]'
                  : 'text-[var(--rm-text-primary)]'
              }`}
            >
              {adjustmentAmount > 0 ? '+' : ''}
              {adjustmentAmount.toLocaleString()}
            </span>
          </div>
        )}

        {receiptTarget.receipt_items.length === 0 && (
          <div className="text-center py-6 bg-[var(--rm-surface-subtle)] rounded-[var(--rm-radius-card)] border border-dashed border-[var(--rm-border)] text-[var(--rm-text-secondary)] text-sm font-semibold">
            購入品目がありません。
          </div>
        )}
      </div>

      <div className="flex justify-start">
        <Button
          variant="icon"
          onClick={handleAddItem}
          className="py-2.5 px-4 shadow-sm"
        >
          ＋ 商品を追加する
        </Button>
      </div>
    </div>
  )
}
