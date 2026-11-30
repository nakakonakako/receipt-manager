import { X } from 'lucide-react'
import React from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DateInput } from '@/components/ui/DateInput'
import { NumberInput } from '@/components/ui/NumberInput'
import { type CsvEditorTableProps } from '../types'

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
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <p role="status" className="text-sm text-[var(--rm-text-secondary)]">
        <span className="font-bold text-[var(--rm-text-primary)]">{parsedData.length.toLocaleString()}件</span>
        を読み取りました。内容を確かめて保存してください。
      </p>

      <details className="rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)]">
        <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-[var(--rm-text-secondary)]">
          元のファイルの中身を見る
        </summary>
        <pre className="max-h-48 overflow-auto border-t border-[var(--rm-border-subtle)] p-3 font-mono text-xs leading-5 text-[var(--rm-text-primary)]">
          {csvText}
        </pre>
      </details>

      <div className="min-h-48 flex-1 overflow-auto rounded-lg border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)]">
        <table className="w-full table-fixed text-sm text-left text-[var(--rm-text-muted)]">
          <thead className="sticky top-0 z-10 bg-[var(--rm-surface-muted)] text-xs uppercase text-[var(--rm-text-secondary)] shadow-sm">
            <tr>
              <th className="pl-2 pr-3 md:px-2 py-3 w-[36%] md:w-[34%] whitespace-nowrap">
                日付
              </th>
              <th className="pl-3 pr-2 md:px-2 py-3 w-[31%] md:w-[33%] whitespace-nowrap">
                店名
              </th>
              <th className="px-2 py-3 w-[20%] md:w-[22%] whitespace-nowrap">
                金額
              </th>
              <th className="px-1 py-3 w-[13%] md:w-[11%] text-center whitespace-nowrap">
                削除
              </th>
            </tr>
          </thead>
          <tbody>
            {parsedData.map((row, i) => (
              <tr key={i} className="border-b border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] hover:bg-[var(--rm-surface-subtle)]">
                <td className="pl-2 pr-3 md:px-2 py-2 overflow-hidden">
                  <DateInput
                    aria-label={`日付 ${i + 1}行目`}
                    value={row.date}
                    onChange={(e) => onDataChange(i, 'date', e.target.value)}
                    wrapClassName={`px-1 text-xs md:px-1.5 md:text-sm ${!row.date ? 'border-[var(--rm-danger)] bg-[var(--rm-danger-subtle)]' : ''}`}
                  />
                </td>
                <td className="pl-3 pr-2 md:px-2 py-2">
                  <Input
                    value={row.store}
                    onChange={(e) => onDataChange(i, 'store', e.target.value)}
                    className="w-full min-w-0"
                  />
                </td>
                <td className="px-2 py-2">
                  <NumberInput
                    value={row.price}
                    onChange={(val) => onDataChange(i, 'price', val)}
                    className="w-full min-w-0"
                  />
                </td>
                <td className="px-1 py-2 text-center">
                  <Button
                    variant="danger"
                    onClick={() => onDeleteRow(i)}
                    className="px-2"
                    aria-label="この行を削除"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:-mx-6 sm:px-6">
        <Button variant="secondary" onClick={onReset} disabled={isSaving}>
          やり直す
        </Button>
          <Button
            variant="primary"
            onClick={onSaveClick}
            disabled={isSaving}
          >
          {isSaving ? '保存しています…' : `${parsedData.length.toLocaleString()}件を保存する`}
        </Button>
      </div>
    </div>
  )
}
