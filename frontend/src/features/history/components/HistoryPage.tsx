import { ArrowDown, ArrowUp, ChevronDown, Pencil, Search, Trash2 } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { BackToTopButton } from '@/components/ui/BackToTopButton'
import { LoadError } from '@/components/ui/LoadError'
import { MonthPicker } from '@/components/MonthPicker'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useHistory } from '../hooks/useHistory'
import { formatAdjustment, getReceiptAdjustment } from '../utils/receiptAdjustment'
import { HistoryDetailPanel } from './HistoryDetailPanel'
import { HistoryEditModal } from './HistoryEditModal'

const HistoryActionIcon: React.FC<{ action: 'edit' | 'delete' }> = ({
  action,
}) => {
  const Icon = action === 'edit' ? Pencil : Trash2
  return <Icon aria-hidden="true" className="h-5 w-5 sm:h-4 sm:w-4" />
}

/** 編集で集計に入れない行の目印 */
const NotCountedLabel: React.FC = () => (
  <span className="shrink-0 text-xs text-[var(--rm-text-muted)]">集計外</span>
)

export const HistoryPage: React.FC = () => {
  const receiptCardRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const touchStartXRef = useRef<number | null>(null)
  const touchStartYRef = useRef<number | null>(null)

  const {
    activeTab,
    setActiveTab,
    isLoading,
    hasInitError,
    retryInit,
    expandedReceiptId,
    setExpandedReceiptId,
    toggleAccordion,
    currentMonth,
    setCurrentMonth,
    allMonths,
    formattedCurrentMonth,
    searchQuery,
    setSearchQuery,
    searchScope,
    submittedQuery,
    clearSearch,
    viewStatus,
    retryLoad,
    sortOrder,
    setSortOrder,
    filteredReceipts,
    receiptTotal,
    filteredCsv,
    csvTotal,
    deleteTarget,
    setDeleteTarget,
    requestDeleteReceipt,
    requestDeleteCsv,
    executeDelete,
    isDeleting,
    editTarget,
    setEditTarget,
    editType,
    openEditReceipt,
    openEditCsv,
    executeEdit,
    isSaving,
    isFetchingMonth,
  } = useHistory()

  const [searchOpen, setSearchOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])
  // PCは右の明細に表示するので、選び直しても閉じない。スマホは行の開閉
  const isWide = useMediaQuery('(min-width: 1024px)')
  const selectReceipt = (id: string) =>
    isWide ? setExpandedReceiptId(id) : toggleAccordion(id)

  if (isLoading) {
    return (
      <div
        role="status"
        className="text-center py-20 text-[var(--rm-text-secondary)] font-semibold flex flex-col items-center gap-3"
      >
        <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin"></span>
        データを読み込み中...
      </div>
    )
  }

  if (hasInitError) {
    return (
      <div className="rm-card p-4 sm:p-5">
        <LoadError onRetry={retryInit} />
      </div>
    )
  }

  // 削除の確認に、何を消すのかを出す
  const deletingReceipt =
    deleteTarget?.type === 'receipt' ? filteredReceipts.find(({ id }) => id === deleteTarget.id) : undefined
  const deletingCsv = deleteTarget?.type === 'csv' ? filteredCsv.find(({ id }) => id === deleteTarget.id) : undefined
  const deleting = deletingReceipt
    ? { name: deletingReceipt.store_name, date: deletingReceipt.date, amount: deletingReceipt.total_amount }
    : deletingCsv
      ? { name: deletingCsv.store, date: deletingCsv.date, amount: deletingCsv.price }
      : null

  // スマホは幅が足りないので短い名前にする
  const statementLabel = isWide ? 'カード明細' : 'カード'
  const monthTotal = (
    <p className="flex flex-col items-center whitespace-nowrap text-xs font-semibold text-[var(--rm-text-secondary)] text-center">
      {formattedCurrentMonth}の
      {activeTab === 'receipts' ? 'レシート' : statementLabel}合計
      <span className="rm-amount text-2xl font-bold text-[var(--rm-text-primary)]">
        {viewStatus === 'ready'
          ? `¥${(activeTab === 'receipts' ? receiptTotal : csvTotal).toLocaleString()}`
          : viewStatus === 'error'
            ? '—'
            : '読み込み中'}
      </span>
    </p>
  )

  return (
    <div className="lg:grid lg:h-[calc(100dvh-3rem)] lg:grid-cols-2 lg:gap-5">
    <div className="rm-card p-4 min-h-[600px] lg:min-h-0 flex flex-col">
      {searchScope === 'current' ? (
        <MonthPicker
          months={allMonths}
          value={currentMonth}
          onChange={setCurrentMonth}
          summary={monthTotal}
        />
      ) : (
        <p className="min-h-11 flex items-center justify-center text-sm font-semibold text-[var(--rm-text-secondary)]">
          全期間の検索
        </p>
      )}
      <div
        aria-hidden="true"
        className="border-t border-[var(--rm-border-subtle)] mt-2"
      />
      <div className="flex flex-wrap sm:grid sm:grid-cols-1 lg:flex items-center gap-1 sm:gap-2 my-2">
        <div className="relative grid grid-cols-2 bg-[var(--rm-surface-muted)] ring-1 ring-inset ring-[var(--rm-border-subtle)] h-11 p-0 sm:ring-0 sm:border sm:border-[var(--rm-border-subtle)] sm:p-0.5 sm:h-9 rounded-xl w-fit sm:w-auto lg:w-fit shrink-0 whitespace-nowrap">
          {/* 選択中の背景は、メニューと同じように左右へ滑らせて移す */}
          <span
            aria-hidden="true"
            className={`absolute inset-y-0 left-0 w-1/2 rounded-lg bg-[var(--rm-surface)] shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none sm:inset-y-0.5 sm:left-0.5 sm:w-[calc(50%-2px)] ${
              activeTab === 'csv' ? 'translate-x-full' : ''
            }`}
          />
          <button
            type="button"
            aria-pressed={activeTab === 'receipts'}
            onClick={() => setActiveTab('receipts')}
            className={`relative h-full min-h-0 px-2 sm:px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors duration-200 flex justify-center items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
              activeTab === 'receipts'
                ? 'text-[var(--rm-primary)]'
                : 'text-[var(--rm-text-secondary)] hover:text-[var(--rm-text-primary)] hover:bg-[color-mix(in_srgb,var(--rm-surface-strong)_70%,transparent)]'
            }`}
          >
            レシート
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'csv'}
            onClick={() => setActiveTab('csv')}
            className={`relative h-full min-h-0 px-2 sm:px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors duration-200 flex justify-center items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
              activeTab === 'csv'
                ? 'text-[var(--rm-primary)]'
                : 'text-[var(--rm-text-secondary)] hover:text-[var(--rm-text-primary)] hover:bg-[color-mix(in_srgb,var(--rm-surface-strong)_70%,transparent)]'
            }`}
          >
            {statementLabel}
          </button>
        </div>
        <div className="flex justify-end gap-1 sm:gap-2 ml-auto sm:ml-0 lg:ml-auto">
          <button
            type="button"
            onClick={() => {
              if (searchOpen) clearSearch()
              setSearchOpen(!searchOpen)
            }}
            aria-label="検索"
            aria-expanded={searchOpen}
            aria-controls="history-search"
            className={`inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-[var(--rm-border)] hover:bg-[var(--rm-surface-subtle)] ${searchOpen ? 'bg-[var(--rm-surface-muted)] text-[var(--rm-text-primary)]' : 'text-[var(--rm-text-secondary)]'}`}
          >
            <Search aria-hidden="true" className="h-5 w-5" />
          </button>
          <button
            onClick={() =>
              setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
            }
            className="inline-flex w-24 sm:w-[6.5rem] items-center justify-center whitespace-nowrap min-h-11 sm:min-h-9 px-2 sm:px-3 text-sm rounded-md border border-[var(--rm-border)] text-[var(--rm-text-secondary)] font-semibold hover:bg-[var(--rm-surface-subtle)]"
          >
            {sortOrder === 'desc' ? (
              <ArrowDown aria-hidden="true" className="mr-1 h-4 w-4 shrink-0" />
            ) : (
              <ArrowUp aria-hidden="true" className="mr-1 h-4 w-4 shrink-0" />
            )}
            {sortOrder === 'desc' ? '新しい順' : '古い順'}
          </button>
        </div>
      </div>
      {searchOpen && (
        <div id="history-search" className="mb-3">
          <input
            ref={searchInputRef}
            type="search"
            placeholder="過去の履歴を検索"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label="過去の履歴を検索"
            className="rm-field w-full min-h-11 px-3"
          />
        </div>
      )}
      {submittedQuery && (
        <div
          className="mb-3 text-sm font-semibold text-[var(--rm-text-secondary)]"
          role="status"
        >
          {`「${submittedQuery}」の全期間検索${viewStatus === 'ready' ? ` · ${activeTab === 'receipts' ? filteredReceipts.length : filteredCsv.length}件` : ''}`}
        </div>
      )}

      <div
        className="flex-1 min-h-0"
        onTouchStart={(e) => {
          if (window.matchMedia('(min-width: 640px)').matches) return
          const touch = e.touches[0]
          touchStartXRef.current = touch?.clientX ?? null
          touchStartYRef.current = touch?.clientY ?? null
        }}
        onTouchEnd={(e) => {
          if (window.matchMedia('(min-width: 640px)').matches) return
          const touch = e.changedTouches[0]
          if (!touch) return
          const startX = touchStartXRef.current
          const startY = touchStartYRef.current
          touchStartXRef.current = null
          touchStartYRef.current = null
          if (startX == null || startY == null) return

          const diffX = touch.clientX - startX
          const diffY = touch.clientY - startY
          if (Math.abs(diffX) < 50 || Math.abs(diffY) > 40) return

          if (diffX < 0 && activeTab === 'receipts') {
            setActiveTab('csv')
          } else if (diffX > 0 && activeTab === 'csv') {
            setActiveTab('receipts')
          }
        }}
      >
        {activeTab === 'receipts' && (
          <div className="h-full overflow-y-auto pr-1 divide-y divide-[var(--rm-border-subtle)]">
            {viewStatus === 'error' ? (
              <div
                role="alert"
                className="text-center py-12 text-[var(--rm-danger)]"
              >
                読み込めませんでした。{' '}
                <button onClick={retryLoad} className="underline min-h-11">
                  再試行
                </button>
              </div>
            ) : isFetchingMonth ? (
              <div
                role="status"
                className="text-center py-16 flex flex-col items-center gap-3 text-[var(--rm-text-secondary)] font-semibold border border-dashed rounded-[var(--rm-radius-panel)] border-[var(--rm-border)] bg-[var(--rm-surface-subtle)]"
              >
                <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin"></span>
                {submittedQuery ? '検索しています…' : '読み込んでいます…'}
              </div>
            ) : filteredReceipts.length === 0 ? (
              <p className="text-center text-[var(--rm-text-secondary)] font-semibold py-16 border border-dashed rounded-[var(--rm-radius-panel)] border-[var(--rm-border)] bg-[var(--rm-surface-subtle)]">
                該当するレシートがありません。
              </p>
            ) : (
              filteredReceipts.map((receipt) => (
                <div
                  key={receipt.id}
                  ref={(el) => {
                    receiptCardRefs.current[receipt.id] = el
                  }}
                  className={
                    expandedReceiptId !== receipt.id
                      ? 'bg-[var(--rm-surface)]'
                      : submittedQuery
                        ? 'bg-[var(--rm-primary-subtle)]'
                        : 'bg-[var(--rm-surface)] lg:bg-[var(--rm-primary-subtle)]'
                  }
                >
                  <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-1 py-2 sm:flex sm:gap-3 sm:px-2 sm:py-2.5">
                    <button
                      type="button"
                      onClick={() => selectReceipt(receipt.id)}
                      aria-label={`${receipt.store_name}の明細`}
                      aria-expanded={expandedReceiptId === receipt.id}
                      // 選択中の行は、下の青い背景が隠れないようホバーの色を付けない
                      className={`absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
                        expandedReceiptId === receipt.id ? '' : 'hover:bg-[var(--rm-surface-subtle)]'
                      }`}
                    />
                    <span className="pointer-events-none relative justify-self-start rm-amount text-sm text-[var(--rm-text-muted)] sm:order-1 sm:shrink-0">
                      {receipt.date}
                    </span>
                    <div className="relative z-10 justify-self-end flex gap-1 sm:order-4 sm:shrink-0 sm:-ml-1">
                      <button
                        onClick={(e) => openEditReceipt(receipt, e)}
                        aria-label={`${receipt.store_name}を編集`}
                        className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 p-2 flex items-center justify-center sm:inline-block text-xl sm:text-base text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-primary)] rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                      >
                        <HistoryActionIcon action="edit" />
                      </button>
                      <button
                        onClick={(e) => requestDeleteReceipt(receipt.id, e)}
                        aria-label={`${receipt.store_name}を削除`}
                        className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 p-2 flex items-center justify-center sm:inline-block text-xl sm:text-base text-[var(--rm-text-secondary)] hover:bg-[var(--rm-danger-subtle)] rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-danger)]"
                      >
                        <HistoryActionIcon action="delete" />
                      </button>
                    </div>
                    <div className="pointer-events-none relative flex min-w-0 items-baseline gap-2 text-base sm:flex-1 sm:order-2">
                      <span className="truncate font-semibold text-[var(--rm-text-primary)]">{receipt.store_name}</span>
                      {receipt.include_in_totals === false && <NotCountedLabel />}
                    </div>
                    <span className="pointer-events-none relative rm-amount font-bold text-[var(--rm-text-primary)] text-right text-lg pr-[14px] sm:pr-0 sm:min-w-24 sm:order-3">
                      ¥{receipt.total_amount.toLocaleString()}
                    </span>
                    <span aria-hidden="true" className={`pointer-events-none relative hidden sm:block lg:hidden sm:order-5 sm:-ml-1 text-[var(--rm-text-muted)] text-xs w-4 text-center transition-transform duration-300 ${expandedReceiptId === receipt.id ? 'rotate-180' : ''}`}>
                      <ChevronDown aria-hidden="true" className="h-4 w-4" />
                    </span>
                  </div>

                  {expandedReceiptId === receipt.id &&
                    receipt.receipt_items.length > 0 && (
                      <div className="p-4 bg-[var(--rm-surface-subtle)] border-t border-[var(--rm-border-subtle)] text-sm lg:hidden">
                        <ul className="space-y-2">
                          {receipt.receipt_items.map((item) => (
                            <li
                              key={item.id || item.item_name}
                              className={`flex justify-between border-b border-[var(--rm-border-subtle)] pb-1 last:border-0 last:pb-0 ${
                                expandedReceiptId === receipt.id &&
                                submittedQuery === item.item_name
                                  ? 'text-[var(--rm-primary)] bg-[var(--rm-primary-subtle)] -mx-2 px-2 py-1 rounded-md'
                                  : 'text-[var(--rm-text-secondary)]'
                              }`}
                            >
                              <span className="truncate pr-4">
                                {item.item_name}
                              </span>
                              <span className="shrink-0 rm-amount text-[var(--rm-text-primary)]">
                                ¥{item.price.toLocaleString()}
                              </span>
                            </li>
                          ))}
                          {getReceiptAdjustment(receipt) !== 0 && (
                            <li className="flex justify-between text-[var(--rm-text-secondary)]">
                              <span>消費税・調整額</span>
                              <span className="rm-amount">{formatAdjustment(getReceiptAdjustment(receipt))}</span>
                            </li>
                          )}
                        </ul>
                      </div>
                    )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'csv' && (
          <div className="h-full overflow-y-auto pr-1 divide-y divide-[var(--rm-border-subtle)]">
            {viewStatus === 'error' ? (
              <div
                role="alert"
                className="text-center py-12 text-[var(--rm-danger)]"
              >
                読み込めませんでした。{' '}
                <button onClick={retryLoad} className="underline min-h-11">
                  再試行
                </button>
              </div>
            ) : isFetchingMonth ? (
              <div
                role="status"
                className="text-center py-16 flex flex-col items-center gap-3 text-[var(--rm-text-secondary)] font-semibold border border-dashed rounded-[var(--rm-radius-panel)] border-[var(--rm-border)] bg-[var(--rm-surface-subtle)]"
              >
                <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin"></span>
                {submittedQuery ? '検索しています…' : '読み込んでいます…'}
              </div>
            ) : filteredCsv.length === 0 ? (
              <p className="text-center text-[var(--rm-text-secondary)] font-semibold py-16 border border-dashed rounded-[var(--rm-radius-panel)] border-[var(--rm-border)] bg-[var(--rm-surface-subtle)]">
                該当する履歴がありません。
              </p>
            ) : (
              filteredCsv.map((csv) => (
                <div
                  key={csv.id}
                  className="bg-[var(--rm-surface)]"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-1 py-2 sm:flex sm:gap-3 sm:px-2 sm:py-2.5">
                    <span className="justify-self-start rm-amount text-sm text-[var(--rm-text-muted)] sm:order-1 sm:shrink-0">
                      {csv.date}
                    </span>
                    <div className="justify-self-end flex gap-1 sm:order-4 sm:shrink-0 sm:-ml-1">
                      <button
                        onClick={() => openEditCsv(csv)}
                        aria-label={`${csv.store}を編集`}
                        className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 p-2 flex items-center justify-center sm:inline-block text-xl sm:text-base text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-primary)] rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                      >
                        <HistoryActionIcon action="edit" />
                      </button>
                      <button
                        onClick={() => requestDeleteCsv(csv.id)}
                        aria-label={`${csv.store}を削除`}
                        className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 p-2 flex items-center justify-center sm:inline-block text-xl sm:text-base text-[var(--rm-text-secondary)] hover:bg-[var(--rm-danger-subtle)] rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-danger)]"
                      >
                        <HistoryActionIcon action="delete" />
                      </button>
                    </div>
                    <div className="flex min-w-0 items-baseline gap-2 text-base sm:flex-1 sm:order-2">
                      <span className="truncate font-semibold text-[var(--rm-text-primary)]">{csv.store}</span>
                      {csv.include_in_totals === false && <NotCountedLabel />}
                    </div>
                    <span className="rm-amount font-bold text-[var(--rm-text-primary)] text-right text-lg pr-[14px] sm:pr-0 sm:min-w-24 sm:order-3">
                      ¥{csv.price.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>

      {/* PCでは右側に明細を出す。スマホは一覧の行を開いて見る */}
      <aside aria-label="明細" className="hidden lg:flex rm-card p-5 min-h-0 flex-col">
        <HistoryDetailPanel
          activeTab={activeTab}
          receipt={
            filteredReceipts.find((receipt) => receipt.id === expandedReceiptId) ?? null
          }
          csvTransactions={viewStatus === 'ready' ? filteredCsv : []}
          highlightedItemName={submittedQuery}
          onEditReceipt={openEditReceipt}
          onDeleteReceipt={requestDeleteReceipt}
        />
      </aside>

      {!isWide && <BackToTopButton />}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title={deleteTarget?.type === 'csv' ? 'このカード明細を削除しますか？' : 'このレシートを削除しますか？'}
        message={
          deleting && (
            <>
              <span className="block break-words text-base font-semibold text-[var(--rm-text-primary)]">
                {deleting.name}
              </span>
              <span className="rm-amount mt-0.5 flex gap-3">
                <span>{deleting.date}</span>
                <span>¥{deleting.amount.toLocaleString()}</span>
              </span>
              <span className="mt-3 block">この操作は取り消せません。</span>
            </>
          )
        }
        confirmLabel={isDeleting ? '削除中...' : '削除する'}
        tone="danger"
        isBusy={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={executeDelete}
      />

      {editTarget && editType && (
        <HistoryEditModal
          editTarget={editTarget}
          editType={editType}
          isSaving={isSaving}
          setEditTarget={setEditTarget}
          onClose={() => setEditTarget(null)}
          onSave={executeEdit}
        />
      )}
    </div>
  )
}
