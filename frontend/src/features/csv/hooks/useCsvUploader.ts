import { useState, useRef, useEffect, useEffectEvent } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { analyzeCsv, findRegisteredRows, saveCsv } from '../api/csvApi'
import { csvAnalysisErrorMessage } from '../utils/csvAnalysisError'
import { csvHeaderSignature, findMatchingPreset, toRequestMapping, withSourceHeader } from '../utils/presetMatch'
import {
  type ParsedTransaction,
  type EditingTransaction,
  type CsvPreset,
  type CsvMapping,
} from '../types'
import { useAuth } from '@/contexts/AuthContext'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useCacheEntry } from '@/hooks/useCacheEntry'
import { type CacheKey, dataCache } from '@/lib/dataCache'
import { supabase } from '@/lib/supabase'
import { storeSorter } from '@/features/storeCategories/storeCategoryApi'
import { DEFAULT_PRESET_ICON, resolvePresetIcon } from '../utils/emoji'
import {
  CSV_REQUEST_SIZE_LIMIT_MESSAGE,
  CSV_ROW_LIMIT_MESSAGE,
  CSV_SIZE_LIMIT_MESSAGE,
  MAX_CSV_FILE_BYTES,
  MAX_CSV_LOGICAL_ROWS,
  countLogicalCsvRecords,
  decodeCsvBytes,
  encodedCsvRequestBytes,
  groupTransactionsByMonth,
  withoutSavedMonths,
} from '../utils/csvLimits'

const CSV_PRESETS: CacheKey<CsvPreset[]> = { id: 'csv-presets', tables: ['csv_presets'] }
const NO_PRESETS: CsvPreset[] = []
const setPresets = (updater: (presets: CsvPreset[]) => CsvPreset[]) => dataCache.update(CSV_PRESETS, updater, NO_PRESETS)

export const useCsvUploader = () => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  // 取り込みをやめるたびに増やし、やめたあとに届いた読み込み結果を捨てる
  const importIdRef = useRef(0)

  const [csvText, setCsvText] = useState<string>('')
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false)
  const [parsedData, setParsedData] = useState<EditingTransaction[]>([])
  const [registeredRows, setRegisteredRows] = useState<EditingTransaction[]>([])
  // 登録済みかを確かめられていないとき true。次に保存する前に確かめ直す
  const needsRegisteredCheckRef = useRef(false)

  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isWaiting, setIsWaiting] = useState<boolean>(false)
  const [waitTime, setWaitTime] = useState<number>(0)
  const [progress, setProgress] = useState({ current: 0, total: 0 })

  const presetsEntry = useCacheEntry(CSV_PRESETS)
  const presets = presetsEntry?.data ?? NO_PRESETS
  const [selectedPresetId, setSelectedPresetId] = useState<string>('')
  const [matchedPresetId, setMatchedPresetId] = useState<string>('')
  const [currentMapping, setCurrentMapping] = useState<CsvMapping | null>(null)
  const [hasTriedPresets, setHasTriedPresets] = useState(false)
  const isLoadingPresets = !presetsEntry && !hasTriedPresets
  const [showPresetSaveModal, setShowPresetSaveModal] = useState<boolean>(false)
  const [newPresetName, setNewPresetName] = useState<string>('')
  const [newPresetIcon, setNewPresetIcon] =
    useState<string>(DEFAULT_PRESET_ICON)

  const [deleteTarget, setDeleteTarget] = useState<{
    id: string
    name: string
  } | null>(null)

  const { getHeaders } = useApiConfig()
  const { session } = useAuth()
  const userId = session?.user.id

  const touchPresetLastUsed = async (presetId: string) => {
    const now = new Date().toISOString()

    const { error } = await supabase
      .from('csv_presets')
      .update({ last_used_at: now })
      .eq('id', presetId)

    if (error) {
      console.error('Failed to update preset last_used_at:', error)
      return
    }

    setPresets((prev) =>
      prev.map((p) => (p.id === presetId ? { ...p, last_used_at: now } : p))
    )
  }

  const loadPresets = useEffectEvent(() => {
    if (!userId) return Promise.resolve()
    return dataCache.load(CSV_PRESETS, async () => {
      const { data, error } = await supabase
        .from('csv_presets')
        .select('*')
        .eq('user_id', userId)
        .order('last_used_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: true })
      if (error) throw error
      return data as CsvPreset[]
    })
  })
  useEffect(() => {
    loadPresets()
      .catch((error: unknown) => console.error('明細の形式の取得に失敗しました:', error))
      .finally(() => setHasTriedPresets(true))
  }, [userId])

  /** CSVを確かめて取り込みを始める。読み込めなければ false */
  const loadFile = async (selectedFile: File): Promise<boolean> => {
    if (selectedFile.size > MAX_CSV_FILE_BYTES) {
      toast.error(CSV_SIZE_LIMIT_MESSAGE)
      return false
    }
    handleReset()

    const buffer = await selectedFile.arrayBuffer()
    const text = decodeCsvBytes(buffer)
    if (countLogicalCsvRecords(text) > MAX_CSV_LOGICAL_ROWS) {
      toast.error(CSV_ROW_LIMIT_MESSAGE)
      return false
    }

    // 見出し行が同じ明細の形式があれば、それを最初から選んでおく
    const matched = findMatchingPreset(presets, text)
    setMatchedPresetId(matched?.id ?? '')
    setSelectedPresetId(matched?.id ?? '')
    setCsvText(text)
    return true
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const selectedFile = input.files?.[0]
    if (selectedFile && !(await loadFile(selectedFile))) input.value = ''
  }

  const handleAnalyze = async () => {
    if (!csvText) return
    if (countLogicalCsvRecords(csvText) > MAX_CSV_LOGICAL_ROWS) {
      toast.error(CSV_ROW_LIMIT_MESSAGE)
      return
    }
    const preset = presets.find((p) => p.id === selectedPresetId)
    if (encodedCsvRequestBytes(csvText, toRequestMapping(preset?.mapping)) > MAX_CSV_FILE_BYTES) {
      toast.error(CSV_REQUEST_SIZE_LIMIT_MESSAGE)
      return
    }
    const headers = await getHeaders()
    if (!headers) return

    const importId = importIdRef.current
    setIsAnalyzing(true)

    try {
      const result = await analyzeCsv(csvText, toRequestMapping(preset?.mapping), headers)
      if (importIdRef.current !== importId) return

      if (result.transactions.length === 0) {
        toast.error(
          'CSVから取引を読み取れませんでした。選んだ明細の形式がこのCSVに合っていない可能性があります。'
        )
        return
      }

      // 確かめられなくても内容は見せ、保存する前に確かめ直す
      const registered = await findRegisteredRows(result.transactions, headers).catch((error: unknown) => {
        console.error('登録済みの明細を確認できませんでした:', error)
        return null
      })
      if (importIdRef.current !== importId) return

      needsRegisteredCheckRef.current = registered === null
      setParsedData(result.transactions.filter((_, i) => !registered?.[i]))
      setRegisteredRows(result.transactions.filter((_, i) => registered?.[i]))
      setCurrentMapping(result.mapping)

      if (selectedPresetId) {
        await touchPresetLastUsed(selectedPresetId)
        // 見出しを覚えていないルールは、今回の見出しを覚えさせて次から自動で選べるようにする
        const learned = preset ? withSourceHeader(preset.mapping, csvText) : undefined
        if (preset && learned) {
          const { error } = await supabase.from('csv_presets').update({ mapping: learned }).eq('id', selectedPresetId)
          if (!error) setPresets((prev) => prev.map((p) => (p.id === selectedPresetId ? { ...p, mapping: learned } : p)))
        }
      }
    } catch (error) {
      if (importIdRef.current !== importId) return
      const status = axios.isAxiosError(error) ? error.response?.status : undefined
      const data: unknown = axios.isAxiosError(error) ? error.response?.data : undefined
      const detail =
        typeof data === 'object' && data !== null && 'detail' in data ? data.detail : undefined
      toast.error(
        status === 413
          ? CSV_REQUEST_SIZE_LIMIT_MESSAGE
          : csvAnalysisErrorMessage(status, detail)
      )
    } finally {
      if (importIdRef.current === importId) setIsAnalyzing(false)
    }
  }

  const handleSavePreset = async () => {
    const trimmedName = newPresetName.trim()
    if (!trimmedName || !currentMapping) return

    if (presets.some((p) => p.name === trimmedName)) {
      toast.error('同じ名前の明細の形式があります。別の名前にしてください。')
      return
    }

    if (!userId) {
      toast.error('ログインの有効期限が切れました。再度ログインしてください。')
      return
    }

    const now = new Date().toISOString()
    const newPreset = {
      user_id: userId,
      name: newPresetName,
      mapping: currentMapping.has_header
        ? { ...currentMapping, source_header: csvHeaderSignature(csvText) }
        : currentMapping,
      icon: resolvePresetIcon(newPresetIcon),
      last_used_at: now,
    }

    const { data, error } = await supabase
      .from('csv_presets')
      .insert([newPreset])
      .select()

    if (error) {
      toast.error('明細の形式を保存できませんでした。もう一度お試しください。')
      return
    }

    if (data && data.length > 0) {
      setPresets((prev) => [...prev, data[0]])

      setShowPresetSaveModal(false)
      setNewPresetName('')
      setNewPresetIcon(DEFAULT_PRESET_ICON)
      handleReset()
    }
  }

  const handleSkipPresetSave = () => {
    setShowPresetSaveModal(false)
    setNewPresetName('')
    setNewPresetIcon(DEFAULT_PRESET_ICON)
    handleReset()
  }

  /** 形式の名前とアイコンをまとめて更新する。成功したら true */
  const updatePreset = async (id: string, name: string, icon: string): Promise<boolean> => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error('形式の名前を入力してください。')
      return false
    }
    if (presets.some((p) => p.id !== id && p.name === trimmedName)) {
      toast.error('同じ名前の明細の形式があります。別の名前にしてください。')
      return false
    }
    const nextIcon = resolvePresetIcon(icon)
    const { error } = await supabase
      .from('csv_presets')
      .update({ name: trimmedName, icon: nextIcon })
      .eq('id', id)
    if (error) {
      toast.error('明細の形式を更新できませんでした。もう一度お試しください。')
      return false
    }
    setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, name: trimmedName, icon: nextIcon } : p)))
    toast.success('明細の形式を更新しました')
    return true
  }

  const openDeleteModal = (id: string, name: string) => {
    setDeleteTarget({ id, name })
  }

  const closeDeleteModal = () => {
    setDeleteTarget(null)
  }

  const executeDeletePreset = async () => {
    if (!deleteTarget) return
    const { error } = await supabase
      .from('csv_presets')
      .delete()
      .eq('id', deleteTarget.id)

    if (error) {
      toast.error('明細の形式を削除できませんでした。もう一度お試しください。')
      return
    }

    setPresets((prev) => prev.filter((p) => p.id !== deleteTarget.id))
    if (selectedPresetId === deleteTarget.id) setSelectedPresetId('')
    closeDeleteModal()
  }

  const handleDataChange = (
    index: number,
    field: keyof ParsedTransaction,
    value: string | number
  ) => {
    const newData = [...parsedData]
    newData[index] = { ...newData[index], [field]: value }
    setParsedData(newData)
  }

  const handleDeleteRow = (index: number) => {
    const newData = parsedData.filter((_, i) => i !== index)
    setParsedData(newData)
  }

  /** 登録済みとして外した明細を、保存する明細に戻す */
  const handleIncludeRegistered = (index: number) => {
    setParsedData([registeredRows[index], ...parsedData])
    setRegisteredRows(registeredRows.filter((_, i) => i !== index))
  }

  const handleReset = () => {
    importIdRef.current += 1
    needsRegisteredCheckRef.current = false
    setIsAnalyzing(false)
    setParsedData([])
    setRegisteredRows([])
    setCsvText('')
    setCurrentMapping(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSaveClick = async () => {
    const headers = await getHeaders()
    if (!headers) return

    setIsSaving(true)
    setProgress({ current: 0, total: 0 })
    const finalData: ParsedTransaction[] = parsedData.map((row) => ({
      ...row,
      price: row.price === '' ? 0 : row.price,
    }))

    if (needsRegisteredCheckRef.current) {
      try {
        const registered = await findRegisteredRows(finalData, headers)
        needsRegisteredCheckRef.current = false
        const count = registered.filter(Boolean).length
        if (count > 0) {
          setParsedData(parsedData.filter((_, i) => !registered[i]))
          setRegisteredRows([...registeredRows, ...parsedData.filter((_, i) => registered[i])])
          setIsSaving(false)
          toast.info(
            count === finalData.length
              ? 'すべて登録済みでした'
              : `登録済みの${count.toLocaleString()}件を外しました。残りを確認して保存してください。`
          )
          return
        }
      } catch (error) {
        console.error('登録済みの明細を確認できませんでした:', error)
        setIsSaving(false)
        toast.error('保存できませんでした。通信状態を確認して、もう一度保存してください。')
        return
      }
    }

    const monthGroups = groupTransactionsByMonth(finalData)
    setProgress({ current: 0, total: monthGroups.length })

    let currentIdx = 0

    while (currentIdx < monthGroups.length) {
      const dataToSend = monthGroups[currentIdx]

      try {
        await saveCsv(dataToSend, headers)

        currentIdx++
        setProgress({ current: currentIdx, total: monthGroups.length })
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 429) {
          setIsWaiting(true)

          for (let i = 90; i >= 0; i--) {
            setWaitTime(i)
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }

          setIsWaiting(false)
        } else {
          console.error('Error saving CSV:', error)
          toast.error(
            currentIdx > 0
              ? `${currentIdx}か月分は保存しました。残った明細を、時間をおいてもう一度保存してください。`
              : '保存できませんでした。通信状態を確認して、もう一度保存してください。'
          )
          // 応答が届かなかっただけで、保存は済んでいることがある
          needsRegisteredCheckRef.current = true
          setParsedData((rows) => withoutSavedMonths(rows, monthGroups.slice(0, currentIdx)))
          break
        }
      }
    }

    // 保存は済んでいるので、分類の失敗は知らせない（統計の画面からやり直せる）
    if (currentIdx > 0) {
      storeSorter.start(getHeaders).catch((error: unknown) => console.error('支払い先を分類できませんでした:', error))
    }

    if (currentIdx === monthGroups.length) {
      toast.success(`${finalData.length}件の取引を保存しました`)

      if (selectedPresetId === '' && currentMapping) {
        setShowPresetSaveModal(true)
      } else {
        handleReset()
      }
    }

    setIsSaving(false)
  }

  return {
    fileInputRef,
    loadFile,
    isLoadingPresets,
    csvText,
    isAnalyzing,
    parsedData,
    registeredRows,
    hasResult: parsedData.length + registeredRows.length > 0,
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
    deleteTarget,
    setSelectedPresetId,
    setNewPresetName,
    setNewPresetIcon,
    handleFileChange,
    handleAnalyze,
    handleSavePreset,
    handleSkipPresetSave,
    openDeleteModal,
    closeDeleteModal,
    executeDeletePreset,
    updatePreset,
    handleDataChange,
    handleDeleteRow,
    handleIncludeRegistered,
    handleReset,
    handleSaveClick,
  }
}
