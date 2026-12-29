import { Check, Columns3, ListChecks } from 'lucide-react'
import React from 'react'
import { Button } from '@/components/ui/Button'
import { type CsvAnalysisFormProps } from '../types'
import { PresetIcon } from './PresetIcon'

interface RuleOptionProps {
  isSelected: boolean
  onSelect: () => void
  icon: React.ReactNode
  title: string
}

const RuleOption: React.FC<RuleOptionProps> = ({ isSelected, onSelect, icon, title }) => (
  <li>
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      onClick={onSelect}
      className={`flex min-h-12 w-full items-center gap-3 rounded-md border px-3 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
        isSelected
          ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)]'
          : 'border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] hover:bg-[var(--rm-surface-subtle)]'
      }`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] text-[var(--rm-text-secondary)]">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--rm-text-primary)]">{title}</span>
      {isSelected && <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--rm-primary)]" />}
    </button>
  </li>
)

/**
 * 読み込んだCSVの解析方法を選ぶ。保存した明細の形式を先に並べ、
 * 選ぶとAIを使わずに読み込む。ファイルの中身は残りの高さいっぱいに表示する。
 */
export const CsvAnalysisForm: React.FC<CsvAnalysisFormProps> = ({
  csvText,
  presets,
  selectedPresetId,
  matchedPresetId,
  onSelectPreset,
  isAnalyzing,
  onAnalyze,
  onReset,
}) => {
  const lineCount = csvText.split(/\r?\n/).filter((line) => line.trim() !== '').length
  const matched = presets.find((p) => p.id === matchedPresetId)
  const others = presets.filter((p) => p.id !== matchedPresetId)
  const mode = selectedPresetId === '' ? 'ai' : selectedPresetId === matchedPresetId ? 'matched' : 'other'
  const otherValue = mode === 'other' ? selectedPresetId : (others[0]?.id ?? '')

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <section aria-labelledby="csv-rule-title">
        <h4 id="csv-rule-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
          読み込み方
        </h4>
        {/* 見出しが同じ明細の形式 → ほかの形式（プルダウン） → AI の3つから選ぶ */}
        <ul role="radiogroup" aria-labelledby="csv-rule-title" className="mt-2 space-y-2">
          {matched && (
            <RuleOption
              isSelected={mode === 'matched'}
              onSelect={() => onSelectPreset(matched.id ?? '')}
              icon={<PresetIcon value={matched.icon} size={18} />}
              title={`${matched.name}（同じ形式）`}
            />
          )}
          {others.length > 0 && (
            <li>
              <div
                className={`flex min-h-12 w-full items-center gap-3 rounded-md border px-3 py-1.5 transition-colors ${
                  mode === 'other'
                    ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)]'
                    : 'border-[var(--rm-border-subtle)] bg-[var(--rm-surface)]'
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'other'}
                  onClick={() => onSelectPreset(otherValue)}
                  className="flex min-w-0 shrink-0 items-center gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] text-[var(--rm-text-secondary)]">
                    <ListChecks aria-hidden="true" className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--rm-text-primary)]">
                    {matched ? 'ほかの形式' : '保存した明細の形式'}
                  </span>
                </button>
                <select
                  value={otherValue}
                  onChange={(e) => onSelectPreset(e.target.value)}
                  aria-label="使う形式"
                  className="rm-field h-10 min-w-0 flex-1 px-2 text-sm"
                >
                  {others.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {mode === 'other' && <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--rm-primary)]" />}
              </div>
            </li>
          )}
          <RuleOption
            isSelected={mode === 'ai'}
            onSelect={() => onSelectPreset('')}
            icon={<Columns3 aria-hidden="true" className="h-[18px] w-[18px]" />}
            title="AIで列を判定する"
          />
        </ul>
      </section>

      <section aria-labelledby="csv-preview-title" className="flex min-h-48 flex-1 flex-col">
        <h4 id="csv-preview-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
          ファイルの中身（{lineCount.toLocaleString()}行）
        </h4>
        <pre className="mt-2 max-h-80 min-h-0 flex-1 overflow-auto lg:max-h-none rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)] p-3 font-mono text-xs leading-5 text-[var(--rm-text-primary)]">
          {csvText}
        </pre>
      </section>

      {/* スマホは main の下余白の分だけ下げ、ボタンの下に行が見えないようにする */}
      <div className="sticky -bottom-3 z-10 sm:-bottom-5 lg:bottom-0 -mx-4 flex justify-end gap-3 rounded-b-[var(--rm-radius-panel)] border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:-mx-6 sm:px-6">
        <Button variant="secondary" onClick={onReset} disabled={isAnalyzing} className="whitespace-nowrap !px-3 text-sm sm:!px-4 sm:text-base">
          ファイルを選び直す
        </Button>
        <Button onClick={onAnalyze} disabled={isAnalyzing} variant="primary" className="whitespace-nowrap">
          {isAnalyzing ? (
            '読み込んでいます…'
          ) : selectedPresetId ? (
            // スマホは2つのボタンを横に並べるので短くする
            <span>
              <span className="hidden sm:inline">この明細の形式で</span>読み込む
            </span>
          ) : (
            'AIで読み込む'
          )}
        </Button>
      </div>
    </div>
  )
}
