import { FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import React, { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { SampleButton } from '@/demo/SampleButton'
import { createSampleCsvFile } from '@/demo/sampleFiles'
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
  const { fileInputRef, handleFileChange, loadFile } = csv
  const { isDemo } = useAuth()

  if (isDemo) {
    return (
      <SampleButton
        label="見本の明細を読み込む"
        note="デモでは見本だけを読み込めます"
        createFile={createSampleCsvFile}
        onFile={async (file) => {
          await loadFile(file)
        }}
      />
    )
  }

  return (
  <label
    className={`flex min-h-12 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--rm-border-field)] bg-[var(--rm-surface)] px-2 font-semibold text-[var(--rm-text-primary)] transition-colors hover:bg-[var(--rm-surface-subtle)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--rm-focus)] ${className}`}
  >
    <FileSpreadsheet aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--rm-text-secondary)]" />
    CSVを読み込む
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

type CsvPreset = CsvUploaderState['presets'][number]

/** 形式の名前とアイコンを変えるモーダル */
const CsvPresetEditModal: React.FC<{
  preset: CsvPreset
  onUpdate: CsvUploaderState['updatePreset']
  onClose: () => void
}> = ({ preset, onUpdate, onClose }) => {
  const [draftName, setDraftName] = useState(preset.name)
  const [draftIcon, setDraftIcon] = useState(preset.icon ?? '')
  const [isSaving, setIsSaving] = useState(false)

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[var(--rm-scrim)] p-4" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-edit-title"
        className="rm-pop w-full max-w-md space-y-5 rounded-[var(--rm-radius-panel)] border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] p-6 shadow-[var(--rm-shadow-popover)]"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
        onSubmit={async (event) => {
          event.preventDefault()
          setIsSaving(true)
          const ok = await onUpdate(preset.id ?? '', draftName, draftIcon)
          setIsSaving(false)
          if (ok) onClose()
        }}
      >
        <h2 id="preset-edit-title" className="text-lg font-bold text-[var(--rm-text-primary)]">
          明細の形式を編集
        </h2>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-[var(--rm-text-secondary)]">名前</span>
          <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} maxLength={50} className="w-full" autoFocus />
        </label>
        <div>
          <span className="mb-2 block text-sm font-semibold text-[var(--rm-text-secondary)]">アイコン</span>
          <CsvIconPicker value={draftIcon} onChange={setDraftIcon} />
        </div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
            キャンセル
          </Button>
          <Button type="submit" variant="primary" disabled={isSaving}>
            保存する
          </Button>
        </div>
      </form>
    </div>
  )
}

const rowIconButton =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:h-9 sm:w-9'

/** 保存した明細の形式1件。編集と削除は別のボタン */
const CsvPresetRow: React.FC<{
  preset: CsvPreset
  onEdit: (preset: CsvPreset) => void
  onDelete: (id: string, name: string) => void
}> = ({ preset, onEdit, onDelete }) => (
  <li className="flex items-center gap-2 sm:min-h-10">
    <span className="shrink-0 text-[var(--rm-text-secondary)]">
      <PresetIcon value={preset.icon} size={16} />
    </span>
    {/* 名前が長いときは、使った日を次の行に送って名前を残す */}
    <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 py-1">
      <span className="max-w-full truncate text-sm text-[var(--rm-text-primary)]">{preset.name}</span>
      <span className="rm-amount text-xs text-[var(--rm-text-muted)]">{formatPresetLastUsedLabel(preset.last_used_at)}</span>
    </span>
    <button
      type="button"
      onClick={() => onEdit(preset)}
      aria-label={`${preset.name}を編集`}
      className={`${rowIconButton} hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-primary)]`}
    >
      <Pencil aria-hidden="true" className="h-4 w-4" />
    </button>
    <button
      type="button"
      onClick={() => onDelete(preset.id ?? '', preset.name)}
      aria-label={`${preset.name}を削除`}
      className={`${rowIconButton} hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)]`}
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </button>
  </li>
)

const PRESET_PREVIEW_COUNT = 5

/** 保存した明細の形式の一覧。最近使った順に5件まで見せ、残りは「すべて表示」で開く */
export const CsvPresetManager: React.FC<CsvPartProps> = ({ csv }) => {
  const { isLoadingPresets, presets, deleteTarget, openDeleteModal, closeDeleteModal, executeDeletePreset, updatePreset } = csv
  const [showAll, setShowAll] = useState(false)
  const [editing, setEditing] = useState<CsvPreset | null>(null)
  const sorted = [...presets].sort((a, b) => (b.last_used_at ?? '').localeCompare(a.last_used_at ?? ''))
  const visible = showAll ? sorted : sorted.slice(0, PRESET_PREVIEW_COUNT)

  return (
    <section aria-labelledby="csv-presets-title">
      <h3 id="csv-presets-title" className="text-xs text-[var(--rm-text-muted)]">
        保存した明細の形式{presets.length > 0 && `（${presets.length}件）`}
      </h3>
      {isLoadingPresets ? (
        <div role="status" aria-label="明細の形式を読み込み中" className="mt-2 space-y-2">
          <div className="h-12 animate-pulse rounded-md bg-[var(--rm-surface-muted)]" />
          <div className="h-12 animate-pulse rounded-md bg-[var(--rm-surface-muted)]" />
        </div>
      ) : presets.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--rm-text-muted)]">
          まだありません。
        </p>
      ) : (
        <>
          <ul className="mt-1">
            {visible.map((p) => (
              <CsvPresetRow key={p.id} preset={p} onEdit={setEditing} onDelete={openDeleteModal} />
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
      {editing && <CsvPresetEditModal preset={editing} onUpdate={updatePreset} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="明細の形式を削除しますか？"
        message={<>「{deleteTarget?.name}」を削除します。取り込み済みの明細は消えません。</>}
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
    registeredRows,
    hasResult,
    handleIncludeRegistered,
    isSaving,
    isWaiting,
    waitTime,
    progress,
    presets,
    selectedPresetId,
    matchedPresetId,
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
      {csvText && !hasResult && (
        <CsvAnalysisForm
          csvText={csvText}
          presets={presets}
          selectedPresetId={selectedPresetId}
          matchedPresetId={matchedPresetId}
          onSelectPreset={setSelectedPresetId}
          isAnalyzing={isAnalyzing}
          onAnalyze={handleAnalyze}
          onReset={handleReset}
        />
      )}

      {hasResult && (
        <CsvEditorTable
          csvText={csvText}
          parsedData={parsedData}
          registeredRows={registeredRows}
          onIncludeRegistered={handleIncludeRegistered}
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
