import React, { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ReceiptEditor } from './ReceiptEditor'
import { saveTransaction } from '../api/receiptApi'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useAuth } from '@/contexts/AuthContext'
import { receiptUploaderStateCache } from '../hooks/receiptUploaderStateCache'
import { type Receipt } from '../types'

/** showIntro: PCで登録画面の右側に置くときは見出しをパネル側に出すので false */
export const ManualRegister: React.FC<{ showIntro?: boolean; onSaved?: () => void }> = ({
  showIntro = true,
  onSaved,
}) => {
  const { getHeaders } = useApiConfig()
  const { session } = useAuth()

  const [resetKey, setResetKey] = useState(0)
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false)

  const getTodayString = () => {
    const d = new Date()
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const emptyReceipt: Receipt = {
    purchase_date: getTodayString(),
    store_name: '',
    items: [],
    total_amount: 0,
    payment_method: 'unknown',
  }

  const handleSave = async (data: Receipt) => {
    const ownerUserId = session?.user.id
    const requestContext = ownerUserId
      ? receiptUploaderStateCache.getRequestContext(ownerUserId)
      : null
    if (!requestContext) return

    try {
      const headers = await getHeaders()
      if (!headers || !receiptUploaderStateCache.isCurrent(requestContext)) {
        return
      }

      await saveTransaction(data, headers)
      onSaved?.()
      if (!receiptUploaderStateCache.isCurrent(requestContext)) return
      toast.success(`${data.purchase_date} ${data.store_name} を保存しました`)
      setResetKey((prev) => prev + 1)
    } catch (error) {
      if (!receiptUploaderStateCache.isCurrent(requestContext)) return
      console.error('レシートの保存に失敗しました:', error)
      toast.error('レシートを保存できませんでした。通信状態を確認して、もう一度保存してください。')
    }
  }

  const handleCancel = () => {
    setIsClearConfirmOpen(true)
  }

  return (
    <div className={showIntro ? 'mx-auto max-w-2xl py-1' : 'flex flex-1 flex-col'}>
      {showIntro && (
        <div className="mb-4 text-center">
          <p className="text-sm font-medium text-[var(--rm-text-secondary)]">
            レシート情報を手動で入力して登録します
          </p>
        </div>
      )}

      <ReceiptEditor
        key={resetKey}
        initialData={emptyReceipt}
        mode="manual"
        embedded={!showIntro}
        onSave={handleSave}
        onCancel={handleCancel}
        cancelLabel="入力を消す"
      />
      <ConfirmDialog
        isOpen={isClearConfirmOpen}
        title="入力内容を消しますか？"
        message="店名・日付・品目の入力がすべて空に戻ります。"
        confirmLabel="消す"
        tone="danger"
        onCancel={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          setIsClearConfirmOpen(false)
          setResetKey((prev) => prev + 1)
        }}
      />
    </div>
  )
}
