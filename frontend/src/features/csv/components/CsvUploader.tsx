import { FileSpreadsheet } from 'lucide-react'
import React from 'react'
import { CsvAnalysisForm } from './CsvAnalysisForm'
import { CsvEditorTable } from './CsvEditorTable'
import { useCsvUploader } from '../hooks/useCsvUploader'
import { CsvPresetSaveModal } from './CsvPresetSaveModal'
import { CsvPresetDeleteModal } from './CsvPresetDeleteModal'
import { CsvPresetRenameModal } from './CsvPresetRenameModal'
import { CsvPresetIconModal } from './CsvPresetIconModal'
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

/** 保存済みの抽出ルール（プリセット）の一覧と、名前・アイコン・削除の操作 */
export const CsvPresetManager: React.FC<CsvPartProps> = ({ csv }) => {
  const {
    isLoadingPresets,
    presets,
    renameTarget,
    editPresetName,
    deleteTarget,
    iconTarget,
    editPresetIcon,
    setEditPresetName,
    setEditPresetIcon,
    openRenameModal,
    closeRenameModal,
    executeRenamePreset,
    openDeleteModal,
    closeDeleteModal,
    executeDeletePreset,
    openIconModal,
    closeIconModal,
    executeUpdateIcon,
  } = csv

  return (
    <>
      <div className="min-h-[120px]">
          <h3 className="mb-2 text-sm font-semibold text-[var(--rm-text-secondary)]">
            保存済みの抽出ルール
          </h3>

          {isLoadingPresets ? (
            <div className="animate-pulse space-y-2">
              <div className="h-12 w-full animate-pulse rounded border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-muted)]"></div>
              <div className="h-12 w-full animate-pulse rounded border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-muted)]"></div>
            </div>
          ) : presets.length > 0 ? (
            <div className="divide-y divide-[var(--rm-border-subtle)]">
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => openIconModal(p.id!, p.name, p.icon)}
                      title="アイコンを変更"
                      aria-label={`${p.name}のアイコンを変更`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--rm-border)] bg-[var(--rm-surface)] text-lg transition-colors hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                    >
                      <PresetIcon value={p.icon} />
                    </button>
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[var(--rm-text-primary)]">
                        {p.name}
                      </span>
                      <span className="text-xs text-[var(--rm-text-muted)]">
                        {formatPresetLastUsedLabel(p.last_used_at)}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => openRenameModal(p.id!, p.name)}
                      className="min-h-11 flex-1 whitespace-nowrap rounded-md border border-[var(--rm-border)] bg-[var(--rm-surface)] px-3 py-1.5 text-sm font-medium text-[var(--rm-text-secondary)] transition-colors hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:flex-none"
                    >
                      名前変更
                    </button>
                    <button
                      onClick={() => openDeleteModal(p.id!, p.name)}
                      className="min-h-11 flex-1 whitespace-nowrap rounded-md border border-[var(--rm-border)] bg-[var(--rm-surface)] px-3 py-1.5 text-sm font-medium text-[var(--rm-danger)] transition-colors hover:bg-[var(--rm-danger-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:flex-none"
                    >
                      削除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)] py-6 text-center text-sm text-[var(--rm-text-muted)]">
              保存した抽出ルールはありません。
              <br />
              CSVを解析して保存すると、次から同じ形式をAIなしで読み込めるよう名前を付けて保存できます。
            </div>
          )}
        </div>
      <CsvPresetRenameModal
        isOpen={!!renameTarget}
        currentName={renameTarget?.name || ''}
        editName={editPresetName}
        onNameChange={setEditPresetName}
        onClose={closeRenameModal}
        onSave={executeRenamePreset}
      />

      <CsvPresetDeleteModal
        isOpen={!!deleteTarget}
        targetName={deleteTarget?.name || ''}
        onClose={closeDeleteModal}
        onDelete={executeDeletePreset}
      />

      <CsvPresetIconModal
        isOpen={!!iconTarget}
        presetName={iconTarget?.name || ''}
        value={editPresetIcon}
        onChange={setEditPresetIcon}
        onClose={closeIconModal}
        onSave={executeUpdateIcon}
      />
    </>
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
    <div className="space-y-6">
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
