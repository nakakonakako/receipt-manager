import { Check, Columns3 } from 'lucide-react'
import React from 'react'
import { Button } from '@/components/ui/Button'
import { type CsvAnalysisFormProps } from '../types'
import { PresetIcon } from './PresetIcon'
import { formatPresetLastUsedShort } from '../utils/date'

interface RuleOptionProps {
  isSelected: boolean
  onSelect: () => void
  icon: React.ReactNode
  title: string
  detail: string
}

const RuleOption: React.FC<RuleOptionProps> = ({ isSelected, onSelect, icon, title, detail }) => (
  <li>
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      onClick={onSelect}
      className={`flex min-h-14 w-full items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
        isSelected
          ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)]'
          : 'border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] hover:bg-[var(--rm-surface-subtle)]'
      }`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] text-[var(--rm-text-secondary)]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[var(--rm-text-primary)]">{title}</span>
        <span className="block truncate text-xs text-[var(--rm-text-muted)]">{detail}</span>
      </span>
      {isSelected && <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--rm-primary)]" />}
    </button>
  </li>
)

/**
 * 読み込んだCSVの解析方法を選ぶ。保存済みの抽出ルールを先に並べ、
 * 選ぶとAIを使わずに読み込む。ファイルの中身は残りの高さいっぱいに表示する。
 */
export const CsvAnalysisForm: React.FC<CsvAnalysisFormProps> = ({
  csvText,
  presets,
  selectedPresetId,
  onSelectPreset,
  isAnalyzing,
  onAnalyze,
  onReset,
}) => {
  const lineCount = csvText.split(/\r?\n/).filter((line) => line.trim() !== '').length

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <section aria-labelledby="csv-rule-title">
        <h4 id="csv-rule-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
          抽出ルールを選ぶ
        </h4>
        <ul
          role="radiogroup"
          aria-labelledby="csv-rule-title"
          className="mt-2 max-h-64 space-y-2 overflow-y-auto p-0.5"
        >
          {presets.map((p) => (
            <RuleOption
              key={p.id}
              isSelected={selectedPresetId === p.id}
              onSelect={() => onSelectPreset(p.id ?? '')}
              icon={<PresetIcon value={p.icon} size={18} />}
              title={p.name}
              detail={`AIを使わずに読み込む・最終使用 ${formatPresetLastUsedShort(p.last_used_at)}`}
            />
          ))}
          <RuleOption
            isSelected={selectedPresetId === ''}
            onSelect={() => onSelectPreset('')}
            icon={<Columns3 aria-hidden="true" className="h-[18px] w-[18px]" />}
            title="AIで列を判定する"
            detail="初めての形式のとき。保存後に抽出ルールとして残せます"
          />
        </ul>
      </section>

      <section aria-labelledby="csv-preview-title" className="flex min-h-48 flex-1 flex-col">
        <h4 id="csv-preview-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
          ファイルの中身（{lineCount.toLocaleString()}行）
        </h4>
        <pre className="mt-2 min-h-0 flex-1 overflow-auto rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)] p-3 font-mono text-xs leading-5 text-[var(--rm-text-primary)]">
          {csvText}
        </pre>
      </section>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-3 border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:-mx-6 sm:flex-row sm:justify-end sm:px-6">
        <Button variant="secondary" onClick={onReset} disabled={isAnalyzing}>
          ファイルを選び直す
        </Button>
        <Button onClick={onAnalyze} disabled={isAnalyzing} variant="primary">
          {isAnalyzing ? '解析しています…' : selectedPresetId ? 'この抽出ルールで読み込む' : 'AIで解析する'}
        </Button>
      </div>
    </div>
  )
}
