import { ChevronDown } from 'lucide-react'
import React from 'react'
import { Button } from '@/components/ui/Button'
import { type CsvAnalysisFormProps } from '../types'
import { PresetIcon } from './PresetIcon'
import {
  formatPresetLastUsedLabel,
  formatPresetLastUsedShort,
} from '../utils/date'

export const CsvAnalysisForm: React.FC<CsvAnalysisFormProps> = ({
  csvText,
  presets,
  selectedPresetId,
  onSelectPreset,
  isAnalyzing,
  onAnalyze,
  onReset,
}) => {
  const selectedPreset = presets.find((p) => p.id === selectedPresetId)

  const selectedDisplayText = selectedPreset
    ? selectedPreset.name
    : 'AIで列を判定する（初めての形式）'

  return (
    <div className="rounded-lg border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)] p-4">
      <h3 className="mb-4 font-bold text-[var(--rm-text-primary)]">解析方法の選択</h3>

      <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-3 rounded shadow-sm border border-[var(--rm-border-subtle)] overflow-hidden">
        <label className="shrink-0 text-sm font-semibold text-[var(--rm-text-secondary)]">
          抽出ルール
        </label>

        <div className="relative flex-1 min-w-0 w-full">
          <select
            value={selectedPresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            aria-label="抽出ルール"
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <option value="">AIで列を判定する（初めての形式）</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}（最終使用:{' '}
                {formatPresetLastUsedShort(p.last_used_at)}）
              </option>
            ))}
          </select>
          <div
            className="pointer-events-none flex min-h-[42px] items-center rounded-md border border-[var(--rm-border)] bg-[var(--rm-surface)] px-3 py-2 pr-8 text-sm text-[var(--rm-text-primary)]"
            aria-hidden="true"
          >
            {selectedPreset && (
              <PresetIcon value={selectedPreset.icon} size={16} className="mr-2 shrink-0 text-[var(--rm-text-secondary)]" />
            )}
            <span className="truncate">{selectedDisplayText}</span>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--rm-text-muted)] text-xs">
              <ChevronDown aria-hidden="true" className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>

      {selectedPreset && (
        <p className="text-xs text-[var(--rm-text-muted)] mb-4 -mt-2 px-1">
          {formatPresetLastUsedLabel(selectedPreset.last_used_at)}
        </p>
      )}

      <pre className="mb-4 max-h-40 overflow-auto rounded-md border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] p-3 font-mono text-xs leading-5 text-[var(--rm-text-primary)]">
        {csvText}
      </pre>

      <div className="flex flex-col sm:flex-row sm:justify-end gap-3">
        <Button
          variant="secondary"
          onClick={onReset}
          disabled={isAnalyzing}
          className="w-full sm:w-auto"
        >
          ファイルを選び直す
        </Button>
        <Button
          onClick={onAnalyze}
          disabled={isAnalyzing}
          variant="primary"
          className="w-full sm:w-auto"
        >
          {isAnalyzing
            ? '解析処理を実行中...'
            : selectedPresetId
              ? 'この抽出ルールで解析する'
              : '解析を開始する'}
        </Button>
      </div>
    </div>
  )
}
