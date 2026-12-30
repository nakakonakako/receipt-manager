import { useState, useEffect, useEffectEvent, useMemo, useReducer, useSyncExternalStore } from 'react'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useCheckRequestCount } from '@/hooks/useCheckRequestCount'
import { dataCache } from '@/lib/dataCache'
import {
  deleteCsvTransaction,
  deleteReceipt,
  updateReceipt,
  updateCsvTransaction,
} from '../api/historyApi'
import {
  applyDeletion,
  applyReceiptEdit,
  applyStatementEdit,
  cachedTransactions,
  loadMonthTransactions,
  monthTransactions,
} from '../api/transactionCache'
import type {
  HistoryReceipt,
  HistoryCsvTransaction,
  HistoryReceiptItem,
} from '../types'
import { toast } from 'sonner'
import { loadMonths } from './monthLoader'
import { searchReducer } from './searchState'
import { useAvailableMonths } from './useTransactions'

const thisMonth = () => {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
}

export const useHistory = () => {
  const { getHeaders } = useApiConfig()

  const [activeTab, setActiveTab] = useState<'receipts' | 'csv'>('receipts')
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(
    null
  )

  // 空なら、記録のある一番新しい月
  const [selectedReceiptMonth, setSelectedReceiptMonth] = useState('')
  const [selectedCsvMonth, setSelectedCsvMonth] = useState('')

  const [search, dispatchSearch] = useReducer(searchReducer, {
    draft: '',
    submitted: '',
  })
  const searchQuery = search.draft
  const submittedQuery = search.submitted
  const setSearchQuery = (value: string) =>
    dispatchSearch({ type: 'edit', value })
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')
  const [failedLoadKey, setFailedLoadKey] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'receipt' | 'csv'
    id: string
  } | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [editTarget, setEditTarget] = useState<
    HistoryReceipt | HistoryCsvTransaction | null
  >(null)
  const [editType, setEditType] = useState<'receipt' | 'csv' | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const { months, hasError: hasInitError, retry: retryInit } = useAvailableMonths()
  const hasMonths = months !== undefined
  const receiptMonths = months?.receipts ?? []
  const csvMonths = months?.csv ?? []
  const currentReceiptMonth = selectedReceiptMonth || receiptMonths[0] || thisMonth()
  const currentCsvMonth = selectedCsvMonth || csvMonths[0] || thisMonth()

  const currentMonth =
    activeTab === 'receipts' ? currentReceiptMonth : currentCsvMonth
  const allMonths = activeTab === 'receipts' ? receiptMonths : csvMonths
  const setCurrentMonth =
    activeTab === 'receipts' ? setSelectedReceiptMonth : setSelectedCsvMonth

  const cached = useSyncExternalStore(dataCache.subscribe, dataCache.getSnapshot)
  const { receipts, csvData } = useMemo(() => {
    const loaded = cachedTransactions(cached)
    return {
      receipts: loaded.flatMap((data) => data.receipts),
      csvData: loaded.flatMap((data) => data.csv_transactions),
    }
  }, [cached])

  const searchScope = submittedQuery ? 'all' : 'current'
  const requiredMonths = searchScope === 'all' ? allMonths : [currentMonth]
  const isReady = hasMonths && requiredMonths.every((month) => cached.get(monthTransactions(month).id)?.isStale === false)
  // 検索中は全部の月を読み直すことになるので、変更の知らせでは動かさず、次に検索したときに確かめる
  const checkRequest = useCheckRequestCount()
  const viewCheckRequest = searchScope === 'all' ? null : checkRequest
  const loadKey = JSON.stringify([searchScope, activeTab, submittedQuery, requiredMonths, retry, viewCheckRequest])
  const loadForView = useEffectEvent((isActive: () => boolean) =>
    loadMonths(
      requiredMonths,
      // 検索ではすべての月を使うので、手元にない月と、変わったと知らされた月だけを読み込む
      (month) => loadMonthTransactions(month, getHeaders, { onlyIfMissing: searchScope === 'all' }),
      isActive
    )
  )
  useEffect(() => {
    if (!hasMonths) return
    let active = true
    loadForView(() => active)
      .then(() => {
        if (active) setFailedLoadKey(null)
      })
      .catch((error: unknown) => {
        console.error('データの取得に失敗しました:', error)
        if (active) setFailedLoadKey(loadKey)
      })
    return () => {
      active = false
    }
  }, [loadKey, isReady, hasMonths])
  const viewStatus = isReady ? 'ready' : failedLoadKey === loadKey ? 'error' : 'loading'
  const isFetchingMonth = viewStatus === 'loading'
  // 開いてから最初の月が出るまでは、画面全体を読み込み中にする
  const isOpening = activeTab === 'receipts' && searchScope === 'current' && !selectedReceiptMonth && isFetchingMonth
  const isLoading = !hasInitError && (!hasMonths || isOpening)
  const clearSearch = () => dispatchSearch({ type: 'clear' })

  const requestDeleteReceipt = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeleteTarget({ type: 'receipt', id })
  }
  const requestDeleteCsv = (id: string) => setDeleteTarget({ type: 'csv', id })

  const executeDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    const id = toast.loading('削除しています...')
    const headers = await getHeaders()
    if (!headers) {
      setIsDeleting(false)
      toast.dismiss(id)
      return
    }

    try {
      if (deleteTarget.type === 'receipt') {
        await deleteReceipt(deleteTarget.id, headers)
      } else {
        await deleteCsvTransaction(deleteTarget.id, headers)
      }
      applyDeletion(deleteTarget.type, deleteTarget.id)
      setDeleteTarget(null)
      toast.success('削除しました', { id })
    } catch (error) {
      console.error('削除に失敗しました:', error)
      toast.error('削除できませんでした。もう一度お試しください。', { id })
    } finally {
      setIsDeleting(false)
    }
  }

  const openEditReceipt = (receipt: HistoryReceipt, e: React.MouseEvent) => {
    e.stopPropagation()
    const copied: HistoryReceipt = JSON.parse(JSON.stringify(receipt))
    copied.receipt_items = copied.receipt_items.filter(
      (item: HistoryReceiptItem) =>
        !item.item_name.includes('自動調整額') &&
        !item.item_name.includes('消費税')
    )
    setEditTarget(copied)
    setEditType('receipt')
  }

  const openEditCsv = (csv: HistoryCsvTransaction) => {
    setEditTarget({ ...csv })
    setEditType('csv')
  }

  const executeEdit = async (target: HistoryReceipt | HistoryCsvTransaction) => {
    if (!editType) return
    setIsSaving(true)
    const id = toast.loading('保存しています...')
    const headers = await getHeaders()
    if (!headers) {
      setIsSaving(false)
      toast.dismiss(id)
      return
    }

    try {
      if (editType === 'receipt') {
        await updateReceipt(
          target.id,
          target as HistoryReceipt,
          headers
        )
        // 直した記録がいちばん新しい月に移っても、見ている月は変えない
        setSelectedReceiptMonth(currentReceiptMonth)
        applyReceiptEdit(target as HistoryReceipt)
      } else {
        await updateCsvTransaction(
          target.id,
          target as HistoryCsvTransaction,
          headers
        )
        setSelectedCsvMonth(currentCsvMonth)
        applyStatementEdit(target as HistoryCsvTransaction)
      }

      setEditTarget(null)
      setEditType(null)
      toast.success('保存しました', { id })
    } catch (error) {
      console.error('更新に失敗しました:', error)
      toast.error('保存できませんでした。もう一度お試しください。', { id })
    } finally {
      setIsSaving(false)
    }
  }

  const formattedCurrentMonth = currentMonth
    ? `${currentMonth.split('-')[0]}年 ${parseInt(currentMonth.split('-')[1])}月`
    : ''

  const { filteredReceipts, receiptTotal } = useMemo(() => {
    let filtered =
      searchScope === 'current'
        ? receipts.filter((r) => r.date.startsWith(currentMonth))
        : [...receipts]
    if (submittedQuery) {
      filtered = filtered.filter(
        (r) =>
          r.store_name.includes(submittedQuery) ||
          r.receipt_items.some(
            (item) =>
              item.item_name.includes(submittedQuery) ||
              (item.search_tags ?? []).some((tag) =>
                tag.includes(submittedQuery)
              )
          )
      )
    }
    filtered.sort((a, b) =>
      sortOrder === 'desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date)
    )
    const total = receipts
      .filter((r) => r.date.startsWith(currentMonth))
      .reduce((sum, r) => sum + r.total_amount, 0)
    return { filteredReceipts: filtered, receiptTotal: total }
  }, [receipts, currentMonth, submittedQuery, sortOrder, searchScope])

  const { filteredCsv, csvTotal } = useMemo(() => {
    let filtered =
      searchScope === 'current'
        ? csvData.filter((c) => c.date.startsWith(currentMonth))
        : [...csvData]
    if (submittedQuery) {
      filtered = filtered.filter((c) => c.store.includes(submittedQuery))
    }
    filtered.sort((a, b) =>
      sortOrder === 'desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date)
    )
    const total = csvData
      .filter((c) => c.date.startsWith(currentMonth))
      .reduce((sum, c) => sum + c.price, 0)
    return { filteredCsv: filtered, csvTotal: total }
  }, [csvData, currentMonth, submittedQuery, sortOrder, searchScope])

  const toggleAccordion = (id: string) =>
    setExpandedReceiptId((prev) => (prev === id ? null : id))

  return {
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
    retryLoad: () => setRetry((value) => value + 1),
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
  }
}
