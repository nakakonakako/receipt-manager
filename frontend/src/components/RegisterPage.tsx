import { ChevronLeft, PencilLine, X } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { ReceiptUploader } from '@/features/receipt/components/ReceiptUploader'
import { ManualRegister } from '@/features/receipt/components/ManualRegister'
import {
  CsvFilePicker,
  CsvPresetManager,
  CsvWorkspace,
} from '@/features/csv/components/CsvUploader'
import { useCsvUploader } from '@/features/csv/hooks/useCsvUploader'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { runViewTransition } from '@/lib/viewTransition'
import { RecentRegistrations } from '@/features/history/components/RecentRegistrations'

// 名前と説明を左、操作を右に置くのは、横に余裕があるPCだけ。
// 手動入力を右に開いている間（beside）は、画面がかなり広いときだけ左を残す。
// 作業中（working）は、中身が枠いっぱいに広がる
type SectionLayout = 'full' | 'beside' | 'working'

const SECTION_CLASS: Record<SectionLayout, string> = {
  full: 'p-4 sm:p-5 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-8 xl:px-8 xl:py-7',
  beside: 'p-4 sm:p-5 xl:px-8 xl:py-7 2xl:grid 2xl:grid-cols-[13rem_minmax(0,1fr)] 2xl:gap-8',
  working: 'flex min-h-0 flex-1 flex-col',
}

interface MethodSectionProps {
  title: string
  description: string
  layout: SectionLayout
  /** 左の名前と説明を隠しても枠の高さが変わらないよう、操作の側に取っておく高さ */
  minHeight?: string
  children: React.ReactNode
}

/** 登録方法1つぶんの枠。名前・短い説明・操作だけを置く */
const MethodSection: React.FC<MethodSectionProps> = ({ title, description, layout, minHeight = '', children }) => (
  <div className={SECTION_CLASS[layout]}>
    {layout !== 'working' && (
      <div className={`mb-3.5 xl:mb-0 ${layout === 'beside' ? 'xl:hidden 2xl:block' : ''}`}>
        <h2 className="text-lg font-bold text-[var(--rm-text-primary)]">{title}</h2>
        <p className="mt-0.5 text-sm leading-relaxed text-[var(--rm-text-secondary)] [word-break:auto-phrase]">
          {description}
        </p>
      </div>
    )}
    <div className={layout === 'working' ? 'flex min-h-0 flex-1 flex-col' : `min-w-0 ${minHeight}`}>{children}</div>
  </div>
)

interface FlowHeaderProps {
  title: string
  onBack: () => void
  backLabel: string
  icon: 'back' | 'close'
  disabled?: boolean
}

/** 手動入力・CSVの取り込み中の見出し */
const FlowHeader: React.FC<FlowHeaderProps> = ({ title, onBack, backLabel, icon, disabled = false }) => {
  const button = (
    <button
      type="button"
      onClick={onBack}
      disabled={disabled}
      aria-label={backLabel}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] disabled:opacity-40"
    >
      {icon === 'back' ? <ChevronLeft aria-hidden="true" className="h-5 w-5" /> : <X aria-hidden="true" className="h-5 w-5" />}
    </button>
  )
  return (
    <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-[var(--rm-border-subtle)] px-2 sm:px-4">
      {icon === 'back' && button}
      <h2 className={`min-w-0 flex-1 text-lg font-bold text-[var(--rm-text-primary)] ${icon === 'close' ? 'pl-2' : ''}`}>
        {title}
      </h2>
      {icon === 'close' && button}
    </div>
  )
}

/**
 * 登録画面。開始画面に「レシート」「手動で入力」「カード明細」の3つの枠を並べ、
 * 選んだ作業の画面に移る。PCの手動入力は、開始画面の右に別の枠として開く。
 */
export const RegisterPage: React.FC<{ onOpenHistory?: () => void }> = ({ onOpenHistory }) => {
  // 保存のたびに増やし、今月の登録を次に見せるときだけ読み直す
  const [savedCount, setSavedCount] = useState(0)
  const handleSaved = () => setSavedCount((count) => count + 1)
  const csv = useCsvUploader(handleSaved)
  const [isManual, setIsManual] = useState(false)
  const [receiptTotal, setReceiptTotal] = useState(0)
  const isWide = useMediaQuery('(min-width: 1024px)')

  const flow = csv.csvText !== '' ? 'csv' : receiptTotal > 0 ? 'receipt' : isManual ? 'manual' : 'start'

  // 取り込み画面を開いたときと結果が出たときは、前の画面のスクロール位置を引き継がず上端から見せる
  const csvCardRef = useRef<HTMLDivElement>(null)
  const isCsvFlow = flow === 'csv'
  const hasCsvResult = csv.parsedData.length > 0
  useEffect(() => {
    if (isCsvFlow) csvCardRef.current?.scrollIntoView({ block: 'start' })
  }, [isCsvFlow, hasCsvResult])

  // 入力欄が細くなりすぎる幅では、スマホと同じく画面を切り替える
  const canOpenBeside = useMediaQuery('(min-width: 1280px)')
  const isManualBeside = canOpenBeside && flow === 'manual'
  const showStart = flow === 'start' || isManualBeside
  const sectionLayout: SectionLayout = isManualBeside ? 'beside' : 'full'
  // PCでは、「手動で入力」の枠の右端から入力欄が出てきて、閉じると枠に戻る
  const manualCardRef = useRef<HTMLElement>(null)
  const manualFormRef = useRef<HTMLDivElement>(null)
  const toggleManual = (open: boolean) => {
    if (!canOpenBeside) {
      setIsManual(open)
      return
    }
    const measure = () => ({
      card: manualCardRef.current?.getBoundingClientRect(),
      form: manualFormRef.current?.getBoundingClientRect(),
    })
    const before = measure()
    runViewTransition(
      'manual',
      () => setIsManual(open),
      () => {
        const after = measure()
        const [opened, closed] = open ? [after, before] : [before, after]
        if (!opened.card || !opened.form || !closed.card) return
        // 入力欄が枠と同じ高さで出始め、横に動く枠とのすき間を保つための位置（index.css で使う）
        const { style } = document.documentElement
        style.setProperty('--rm-form-shift', `${closed.card.right - opened.card.right}px`)
        style.setProperty('--rm-form-top', `${Math.max(0, opened.card.top - opened.form.top)}px`)
        style.setProperty('--rm-form-bottom', `${Math.max(0, opened.form.bottom - opened.card.bottom)}px`)
      }
    )
  }

  const manualForm = (
    <div
      ref={manualFormRef}
      data-motion-part="manual-form"
      className={`${flow === 'manual' ? 'flex' : 'hidden'} rm-card min-h-0 w-full min-w-0 flex-col overflow-hidden ${
        isManualBeside ? 'max-w-3xl flex-1 lg:max-h-[calc(100dvh-3rem)]' : 'max-w-3xl'
      }`}
    >
      <FlowHeader
        title="手動で入力"
        onBack={() => toggleManual(false)}
        backLabel={isManualBeside ? '手動入力を閉じる' : '登録方法の選択に戻る'}
        icon={isManualBeside ? 'close' : 'back'}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-1 flex-col px-4 pt-4 sm:px-6 sm:pt-6">
          <ManualRegister showIntro={false} onSaved={handleSaved} />
        </div>
      </div>
    </div>
  )

  // 撮影・画像選択を始めたら手動入力は閉じる（入力の途中は残る）
  const receipt = (
    <ReceiptUploader
      onSaved={handleSaved}
      onStatusChange={({ total }) => {
        setReceiptTotal(total)
        if (total > 0) setIsManual(false)
      }}
    />
  )

  // ReceiptUploader は開始画面とレシートの作業画面で同じ位置に置く。
  // 位置が変わると作り直され、撮影中のカメラが1枚目で閉じてしまう
  const isReceiptFlow = flow === 'receipt'
  return (
    <div
      className={
        isReceiptFlow || flow === 'csv'
          ? 'flex min-w-0 flex-col items-center lg:h-[calc(100dvh-3rem)]'
          : `flex min-w-0 justify-center gap-6 ${isManualBeside ? 'items-start' : ''}`
      }
    >
      {/* 左の枠は上端にそろえ、右の手動入力の高さが変わっても動かないようにする */}
      <div
        className={
          flow === 'csv' || (flow === 'manual' && !isManualBeside)
            ? 'hidden'
            : isReceiptFlow
              ? 'flex min-h-0 w-full max-w-[75rem] flex-col lg:flex-1'
              : `w-full max-w-md shrink-0 space-y-4 ${
                  isManualBeside ? 'xl:w-[24.5rem]' : 'xl:w-[39.5rem] xl:max-w-none'
                } 2xl:w-[43.5rem] 2xl:max-w-none`
        }
      >
        <section
          data-motion-part="receipt"
          className={`rm-card overflow-hidden ${isReceiptFlow ? 'flex min-h-0 flex-1 flex-col' : ''}`}
        >
          <MethodSection
            title="レシート"
            description="撮影した画像から店名・日付・品目を読み取ります"
            layout={isReceiptFlow ? 'working' : sectionLayout}
          >
            {receipt}
          </MethodSection>
        </section>

        {showStart && (
          <section ref={manualCardRef} data-motion-part="manual-card" className="rm-card overflow-hidden">
            <MethodSection
              title="手動で入力"
              description="レシートがないときに"
              layout={sectionLayout}
              minHeight="xl:min-h-[3.3rem]"
            >
              <button
                type="button"
                onClick={() => toggleManual(!isManual)}
                aria-pressed={isManual}
                aria-label="手動で入力する"
                className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-md border font-semibold text-[var(--rm-text-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
                  isManual
                    ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)]'
                    : 'border-[var(--rm-border-field)] bg-[var(--rm-surface)] hover:bg-[var(--rm-surface-subtle)]'
                }`}
              >
                <PencilLine aria-hidden="true" className="h-5 w-5 text-[var(--rm-text-secondary)]" />
                入力する
              </button>
            </MethodSection>
          </section>
        )}

        {showStart && (
          <section data-motion-part="statement" className="rm-card overflow-hidden">
            <MethodSection
              title="カード明細"
              description="カード会社のサイトで入手したCSVから、まとめて登録します"
              layout={sectionLayout}
              minHeight="xl:min-h-19"
            >
              <CsvFilePicker csv={csv} className="w-full" />
              {csv.presets.length > 0 && (
                <div className="mt-4">
                  <CsvPresetManager csv={csv} />
                </div>
              )}
            </MethodSection>
          </section>
        )}
      </div>

      {flow === 'csv' && (
        // スマホは画面全体のスクロールに任せ、下のボタンを画面の下端に固定する
        <div
          ref={csvCardRef}
          className="rm-card flex min-h-0 w-full max-w-[75rem] min-w-0 scroll-mt-3 flex-col lg:flex-1 lg:overflow-hidden"
        >
          <FlowHeader
            title="カード明細の取り込み"
            onBack={csv.handleReset}
            backLabel="取り込みをやめる"
            icon="close"
            disabled={csv.isSaving}
          />
          <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-4 sm:px-6 sm:pt-6">
              <CsvWorkspace csv={csv} />
            </div>
          </div>
        </div>
      )}

      {/* PCの開始画面の右側。手動入力を開いている間は入力欄と入れ替わる */}
      {isWide && (
        <div data-motion-part="recent" className={flow === 'start' ? 'min-w-0 max-w-md flex-1' : 'hidden'}>
          <RecentRegistrations
            isVisible={flow === 'start'}
            savedCount={savedCount}
            onOpenHistory={onOpenHistory}
          />
        </div>
      )}

      {manualForm}
    </div>
  )
}
