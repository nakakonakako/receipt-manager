import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { analyzeCsv, saveCsv } from '../api/csvApi'
import { csvAnalysisErrorMessage } from '../utils/csvAnalysisError'
import {
  type ParsedTransaction,
  type EditingTransaction,
  type CsvPreset,
  type CsvMapping,
} from '../types'
import { useApiConfig } from '@/hooks/useApiConfig'
import { supabase } from '@/lib/supabase'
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
} from '../utils/csvLimits'

export const useCsvUploader = () => {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [csvText, setCsvText] = useState<string>('')
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false)
  const [parsedData, setParsedData] = useState<EditingTransaction[]>([])

  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isWaiting, setIsWaiting] = useState<boolean>(false)
  const [waitTime, setWaitTime] = useState<number>(0)
  const [progress, setProgress] = useState({ current: 0, total: 0 })

  const [presets, setPresets] = useState<CsvPreset[]>([])
  const [selectedPresetId, setSelectedPresetId] = useState<string>('')
  const [currentMapping, setCurrentMapping] = useState<CsvMapping | null>(null)
  const [isLoadingPresets, setIsLoadingPresets] = useState<boolean>(true)
  const [showPresetSaveModal, setShowPresetSaveModal] = useState<boolean>(false)
  const [newPresetName, setNewPresetName] = useState<string>('')
  const [newPresetIcon, setNewPresetIcon] =
    useState<string>(DEFAULT_PRESET_ICON)

  const [renameTarget, setRenameTarget] = useState<{
    id: string
    name: string
  } | null>(null)
  const [editPresetName, setEditPresetName] = useState<string>('')
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string
    name: string
  } | null>(null)
  const [iconTarget, setIconTarget] = useState<{
    id: string
    name: string
  } | null>(null)
  const [editPresetIcon, setEditPresetIcon] = useState<string>('')

  const { getHeaders } = useApiConfig()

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

  useEffect(() => {
    const fetchPresets = async () => {
      setIsLoadingPresets(true)

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setIsLoadingPresets(false)
        return
      }

      const { data, error } = await supabase
        .from('csv_presets')
        .select('*')
        .eq('user_id', user.id)
        .order('last_used_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: true })

      if (data && !error) setPresets(data)

      setIsLoadingPresets(false)
    }
    fetchPresets()
  }, [])

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      if (selectedFile.size > MAX_CSV_FILE_BYTES) {
        toast.error(CSV_SIZE_LIMIT_MESSAGE)
        e.target.value = ''
        return
      }
      handleReset()

      const buffer = await selectedFile.arrayBuffer()
      const text = decodeCsvBytes(buffer)
      if (countLogicalCsvRecords(text) > MAX_CSV_LOGICAL_ROWS) {
        toast.error(CSV_ROW_LIMIT_MESSAGE)
        e.target.value = ''
        return
      }

      setCsvText(text)
    }
  }

  const handleAnalyze = async () => {
    if (!csvText) return
    if (countLogicalCsvRecords(csvText) > MAX_CSV_LOGICAL_ROWS) {
      toast.error(CSV_ROW_LIMIT_MESSAGE)
      return
    }
    const preset = presets.find((p) => p.id === selectedPresetId)
    if (encodedCsvRequestBytes(csvText, preset?.mapping) > MAX_CSV_FILE_BYTES) {
      toast.error(CSV_REQUEST_SIZE_LIMIT_MESSAGE)
      return
    }
    const headers = await getHeaders()
    if (!headers) return

    setIsAnalyzing(true)

    try {
      const result = await analyzeCsv(csvText, preset?.mapping, headers)

      if (result.transactions.length === 0) {
        toast.error(
          'CSVから取引を読み取れませんでした。選んだ抽出ルールがこのCSVに合っていない可能性があります。'
        )
        return
      }

      setParsedData(result.transactions)
      setCurrentMapping(result.mapping)

      if (selectedPresetId) {
        await touchPresetLastUsed(selectedPresetId)
      }
    } catch (error) {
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
      setIsAnalyzing(false)
    }
  }

  const handleSavePreset = async () => {
    const trimmedName = newPresetName.trim()
    if (!trimmedName || !currentMapping) return

    if (presets.some((p) => p.name === trimmedName)) {
      toast.error('同じ名前の抽出ルールがあります。別の名前にしてください。')
      return
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      toast.error('ログインの有効期限が切れました。再度ログインしてください。')
      return
    }

    const now = new Date().toISOString()
    const newPreset = {
      user_id: user.id,
      name: newPresetName,
      mapping: currentMapping,
      icon: resolvePresetIcon(newPresetIcon),
      last_used_at: now,
    }

    const { data, error } = await supabase
      .from('csv_presets')
      .insert([newPreset])
      .select()

    if (error) {
      toast.error('抽出ルールを保存できませんでした。もう一度お試しください。')
      return
    }

    if (data && data.length > 0) {
      setPresets([...presets, data[0]])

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

  const openRenameModal = (id: string, currentName: string) => {
    setRenameTarget({ id, name: currentName })
    setEditPresetName(currentName)
  }

  const closeRenameModal = () => {
    setRenameTarget(null)
    setEditPresetName('')
  }

  const executeRenamePreset = async () => {
    if (!renameTarget) return
    const trimmedName = editPresetName.trim()

    if (!trimmedName || trimmedName === renameTarget.name) {
      closeRenameModal()
      return
    }

    if (
      presets.some((p) => p.id !== renameTarget.id && p.name === trimmedName)
    ) {
      toast.error('同じ名前の抽出ルールがあります。別の名前にしてください。')
      return
    }

    const { error } = await supabase
      .from('csv_presets')
      .update({ name: trimmedName })
      .eq('id', renameTarget.id)
    if (error) {
      toast.error('抽出ルールの名前を変更できませんでした。もう一度お試しください。')
      return
    }

    setPresets((prev) =>
      prev.map((p) =>
        p.id === renameTarget.id ? { ...p, name: trimmedName } : p
      )
    )
    closeRenameModal()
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
      toast.error('抽出ルールを削除できませんでした。もう一度お試しください。')
      return
    }

    setPresets((prev) => prev.filter((p) => p.id !== deleteTarget.id))
    if (selectedPresetId === deleteTarget.id) setSelectedPresetId('')
    closeDeleteModal()
  }

  const openIconModal = (id: string, name: string, currentIcon?: string) => {
    setIconTarget({ id, name })
    setEditPresetIcon(resolvePresetIcon(currentIcon))
  }

  const closeIconModal = () => {
    setIconTarget(null)
    setEditPresetIcon('')
  }

  const executeUpdateIcon = async () => {
    if (!iconTarget) return
    const nextIcon = resolvePresetIcon(editPresetIcon)

    const { error } = await supabase
      .from('csv_presets')
      .update({ icon: nextIcon })
      .eq('id', iconTarget.id)
    if (error) {
      toast.error('アイコンを変更できませんでした。もう一度お試しください。')
      return
    }

    setPresets((prev) =>
      prev.map((p) => (p.id === iconTarget.id ? { ...p, icon: nextIcon } : p))
    )
    closeIconModal()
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

  const handleReset = () => {
    setParsedData([])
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
              ? `${currentIdx}か月分は保存しました。残りを保存できませんでした。時間をおいて「保存する」を押し直してください。`
              : '保存できませんでした。通信状態を確認して、もう一度保存してください。'
          )
          break
        }
      }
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
    isLoadingPresets,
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
    renameTarget,
    editPresetName,
    deleteTarget,
    iconTarget,
    editPresetIcon,
    setSelectedPresetId,
    setNewPresetName,
    setNewPresetIcon,
    setEditPresetName,
    setEditPresetIcon,
    handleFileChange,
    handleAnalyze,
    handleSavePreset,
    handleSkipPresetSave,
    openRenameModal,
    closeRenameModal,
    executeRenamePreset,
    openDeleteModal,
    closeDeleteModal,
    executeDeletePreset,
    openIconModal,
    closeIconModal,
    executeUpdateIcon,
    handleDataChange,
    handleDeleteRow,
    handleReset,
    handleSaveClick,
  }
}
