import { FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import React, { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/Input'
import { CsvIconPicker } from './CsvIconPicker'
import { CsvAnalysisForm } from './CsvAnalysisForm'
import { CsvEditorTable } from './CsvEditorTable'
import { useCsvUploader } from '../hooks/useCsvUploader'
import { CsvPresetSaveModal } from './CsvPresetSaveModal'
import { PresetIcon } from './PresetIcon'
import { formatPresetLastUsedLabel } from '../utils/date'

/** 登録画面で共有する CSV 取り込みの状態（フックは登録画面で1つだけ持つ） */
export type CsvUploaderState = ReturnType<typeof useCsvUploader>

interface CsvPartProps {
  csv: CsvUploaderState
}

/** CSV ファイルを選ぶボタン。選ぶと取り込み画面が開く */
export const CsvFilePicker: React.FC<CsvPartProps & { className?: string }> = ({ csv, className = '' }) => {
  const { fileInputRef, handleFileChange } = csv
  return (
  <label
    className={`flex min-h-20 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[var(--rm-border)] bg-[var(--rm-surface)] p-4 text-left transition-colors hover:bg-[var(--rm-surface-subtle)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--rm-focus)] ${className}`}
  >
    <FileSpreadsheet aria-hidden="true" className="h-8 w-8 shrink-0 text-[var(--rm-text-secondary)]" strokeWidth={1.75} />
    <span className="min-w-0">
      <span className="block font-semibold text-[var(--rm-text-primary)]">CSVを読み込む</span>
      <span className="block text-xs text-[var(--rm-text-muted)]">
        カードや電子マネーの利用明細。20,000行・20MiBまで
      </span>
    </span>
    <input
      type="file"
      accept=".csv,text/csv"
      ref={fileInputRef}
      onChange={handleFileChange}
      className="sr-only"
    />
  </label>
  )
}

/** 保存済みの抽出ルール1件。編集ボタンでその場に名前とアイコンの入力を開く */
const CsvPresetRow: React.FC<{
  preset: CsvUploaderState['presets'][number]
  onUpdate: CsvUploaderState['updatePreset']
  onDelete: (id: string, name: string) => void
}> = ({ preset, onUpdate, onDelete }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [draftName, setDraftName] = useState(preset.name)
  const [draftIcon, setDraftIcon] = useState(preset.icon ?? '')
  const [isSaving, setIsSaving] = useState(false)

  if (!isEditing) {
    return (
      <li className="flex items-center gap-3 py-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--rm-border-subtle)] text-[var(--rm-text-secondary)]">
          <PresetIcon value={preset.icon} size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[var(--rm-text-primary)]">{preset.name}</span>
          <span className="block text-xs text-[var(--rm-text-muted)]">{formatPresetLastUsedLabel(preset.last_used_at)}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setDraftName(preset.name)
            setDraftIcon(preset.icon ?? '')
            setIsEditing(true)
          }}
          aria-label={`${preset.name}を編集`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:h-9 sm:w-9"
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </button>
      </li>
    )
  }

  return (
    <li className="space-y-3 py-3">
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-[var(--rm-text-secondary)]">名前</span>
        <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} className="w-full" autoFocus />
      </label>
      <CsvIconPicker value={draftIcon} onChange={setDraftIcon} />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onDelete(preset.id ?? '', preset.name)}
          className="mr-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-[var(--rm-danger)] hover:bg-[var(--rm-danger-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:min-h-9"
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          削除
        </button>
        <Button variant="secondary" onClick={() => setIsEditing(false)} disabled={isSaving}>
          キャンセル
        </Button>
        <Button
          variant="primary"
          disabled={isSaving}
          onClick={async () => {
            setIsSaving(true)
            const ok = await onUpdate(preset.id ?? '', draftName, draftIcon)
            setIsSaving(false)
            if (ok) setIsEditing(false)
          }}
        >
          保存する
        </Button>
      </div>
    </li>
  )
}

const PRESET_PREVIEW_COUNT = 5

/** 保存済みの抽出ルールの一覧。最近使った順に5件まで見せ、残りは「すべて表示」で開く */
export const CsvPresetManager: React.FC<CsvPartProps> = ({ csv }) => {
  const { isLoadingPresets, presets, deleteTarget, openDeleteModal, closeDeleteModal, executeDeletePreset, updatePreset } = csv
  const [showAll, setShowAll] = useState(false)
  const sorted = [...presets].sort((a, b) => (b.last_used_at ?? '').localeCompare(a.last_used_at ?? ''))
  const visible = showAll ? sorted : sorted.slice(0, PRESET_PREVIEW_COUNT)

  return (
    <section aria-labelledby="csv-presets-title">
      <h3 id="csv-presets-title" className="text-sm font-semibold text-[var(--rm-text-secondary)]">
        保存済みの抽出ルール{presets.length > 0 && `（${presets.length}件）`}
      </h3>
      {isLoadingPresets ? (
        <div role="status" aria-label="抽出ルールを読み込み中" className="mt-2 space-y-2">
          <div className="h-12 animate-pulse rounded-md bg-[var(--rm-surface-muted)]" />
          <div className="h-12 animate-pulse rounded-md bg-[var(--rm-surface-muted)]" />
        </div>
      ) : presets.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--rm-text-muted)]">
          まだありません。AIで解析したCSVを保存するときに名前を付けると、次から同じ形式をAIを使わずに読み込めます。
        </p>
      ) : (
        <>
          <ul className="mt-1 divide-y divide-[var(--rm-border-subtle)]">
            {visible.map((p) => (
              <CsvPresetRow key={p.id} preset={p} onUpdate={updatePreset} onDelete={openDeleteModal} />
            ))}
          </ul>
          {sorted.length > PRESET_PREVIEW_COUNT && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              className="mt-1 min-h-11 text-sm font-semibold text-[var(--rm-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:min-h-9"
            >
              {showAll ? '最近使った5件だけ表示' : `すべて表示（ほか${sorted.length - PRESET_PREVIEW_COUNT}件）`}
            </button>
          )}
        </>
      )}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="抽出ルールを削除しますか？"
        message={<>「{deleteTarget?.name}」を削除します。保存済みの取引は消えません。</>}
        confirmLabel="削除する"
        tone="danger"
        onCancel={closeDeleteModal}
        onConfirm={executeDeletePreset}
      />
    </section>
  )
}

/** 読み込んだ CSV の解析方法の選択と、解析結果の確認・保存 */
export const CsvWorkspace: React.FC<CsvPartProps> = ({ csv }) => {
  const {
    csvText,
    isAnalyzing,
    parsedData,
    isSaving,
    isWaiting,
    waitTime,
    progress,
    presets,
    selectedPresetId,
    newPresetName,
    newPresetIcon,
    showPresetSaveModal,
    setSelectedPresetId,
    setNewPresetName,
    setNewPresetIcon,
    handleAnalyze,
    handleSavePreset,
    handleSkipPresetSave,
    handleDataChange,
    handleDeleteRow,
    handleReset,
    handleSaveClick,
  } = csv

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {csvText && parsedData.length === 0 && (
        <CsvAnalysisForm
          csvText={csvText}
          presets={presets}
          selectedPresetId={selectedPresetId}
          onSelectPreset={setSelectedPresetId}
          isAnalyzing={isAnalyzing}
          onAnalyze={handleAnalyze}
          onReset={handleReset}
        />
      )}

      {parsedData.length > 0 && (
        <CsvEditorTable
          csvText={csvText}
          parsedData={parsedData}
          onDataChange={handleDataChange}
          onDeleteRow={handleDeleteRow}
          isSaving={isSaving}
          isWaiting={isWaiting}
          waitTime={waitTime}
          progress={progress}
          onReset={handleReset}
          onSaveClick={handleSaveClick}
        />
      )}

      <CsvPresetSaveModal
        isOpen={showPresetSaveModal}
        presetName={newPresetName}
        presetIcon={newPresetIcon}
        onNameChange={setNewPresetName}
        onIconChange={setNewPresetIcon}
        onSkip={handleSkipPresetSave}
        onSave={handleSavePreset}
      />
    </div>
  )
}
