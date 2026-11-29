import React, { useState } from 'react'
import { ReceiptEditor } from './ReceiptEditor'
import { saveTransaction } from '../api/receiptApi'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useAuth } from '@/contexts/AuthContext'
import { receiptUploaderStateCache } from '../hooks/receiptUploaderStateCache'
import { type Receipt } from '../types'

/** showIntro: PCで登録画面の右側に置くときは見出しをパネル側に出すので false */
export const ManualRegister: React.FC<{ showIntro?: boolean }> = ({ showIntro = true }) => {
  const { getHeaders } = useApiConfig()
  const { session } = useAuth()

  const [resetKey, setResetKey] = useState(0)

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
      if (!receiptUploaderStateCache.isCurrent(requestContext)) return
      alert(`${data.store_name}のレシートを保存しました！`)
      setResetKey((prev) => prev + 1)
    } catch (error) {
      if (!receiptUploaderStateCache.isCurrent(requestContext)) return
      console.error('レシートの保存に失敗しました:', error)
      alert('レシートの保存に失敗しました。再度お試しください。')
    }
  }

  const handleCancel = () => {
    if (confirm('入力中の内容を全てクリアしますか？')) {
      setResetKey((prev) => prev + 1)
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-1">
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
        onSave={handleSave}
        onCancel={handleCancel}
      />
    </div>
  )
}
