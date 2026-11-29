import { useState } from 'react'
import { ReceiptUploader } from '@/features/receipt/components/ReceiptUploader'
import { CsvUploader } from '@/features/csv/components/CsvUploader'
import { ManualRegister } from '@/features/receipt/components/ManualRegister'
import { useMediaQuery } from '@/hooks/useMediaQuery'

type InputType = 'camera' | 'manual' | 'csv'

const INPUT_TYPES: { key: InputType; label: string }[] = [
  { key: 'camera', label: 'レシート撮影' },
  { key: 'manual', label: '手動入力' },
  { key: 'csv', label: 'CSV読込' },
]

export const RegisterPage = () => {
  const [selectedType, setInputType] = useState<InputType>('camera')
  // PCでは手動入力をレシート撮影の右側に置くので、切り替えは2つにする
  const isWide = useMediaQuery('(min-width: 1024px)')
  const inputTypes = isWide
    ? INPUT_TYPES.filter((type) => type.key !== 'manual').map((type) =>
        type.key === 'camera' ? { ...type, label: 'レシート撮影・手動入力' } : type
      )
    : INPUT_TYPES
  const inputType = isWide && selectedType === 'manual' ? 'camera' : selectedType

  return (
    <div className="space-y-6">
      <div className="relative flex rounded-xl border border-[var(--rm-border)] bg-[var(--rm-surface-muted)] p-1 shadow-sm">
        {/* 選択中の白い面を滑らせて移す */}
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/var(--segments))] rounded-lg bg-[var(--rm-surface)] shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={
            {
              '--segments': inputTypes.length,
              transform: `translateX(${inputTypes.findIndex((type) => type.key === inputType) * 100}%)`,
            } as React.CSSProperties
          }
        />
        {inputTypes.map((type) => (
          <button
            key={type.key}
            type="button"
            onClick={() => setInputType(type.key)}
            aria-pressed={inputType === type.key}
            className={`relative min-h-11 flex-1 rounded-lg px-2 py-2 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
              inputType === type.key
                ? 'text-[var(--rm-primary)]'
                : 'text-[var(--rm-text-secondary)] hover:text-[var(--rm-text-primary)]'
            }`}
          >
            {type.label}
          </button>
        ))}
      </div>

      <div className="rm-card min-w-0 p-3 sm:p-5">
        {inputType === 'camera' ? (
          <ReceiptUploader />
        ) : inputType === 'csv' ? (
          <CsvUploader />
        ) : (
          <ManualRegister />
        )}
      </div>

      <p className="text-center text-sm text-[var(--rm-text-muted)] lg:hidden">
        {inputType === 'camera' && (
          <>
            カメラで撮影したレシート画像から
            <br />
            自動でデータを抽出して登録できます。
          </>
        )}
        {inputType === 'manual' && 'レシートの内容を直接入力して登録できます。'}
        {inputType === 'csv' &&
          'CSVファイルから取引データを一括で登録できます。'}
      </p>
    </div>
  )
}
