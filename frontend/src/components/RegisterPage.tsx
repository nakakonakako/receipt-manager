import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileUp,
  PencilLine,
  ReceiptText,
  ScanText,
  X,
  type LucideIcon,
} from 'lucide-react'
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

type Method = 'receipt' | 'manual' | 'statement'

// 3つの登録方法を見分ける色（index.css の --rm-method-*）。枠の上端・見出しのアイコン・左の説明だけに使う
const METHOD_STYLE: Record<Method, { accent: string; tile: string; guide: string; icon: string }> = {
  receipt: {
    accent: 'border-t-[var(--rm-method-receipt)]',
    tile: 'bg-[var(--rm-method-receipt-subtle)] text-[var(--rm-method-receipt)]',
    guide: 'border-[var(--rm-method-receipt)]/45 bg-[var(--rm-method-receipt-subtle)]',
    icon: 'text-[var(--rm-method-receipt)]',
  },
  manual: {
    accent: 'border-t-[var(--rm-method-manual)]',
    tile: 'bg-[var(--rm-method-manual-subtle)] text-[var(--rm-method-manual)]',
    guide: 'border-[var(--rm-method-manual)]/45 bg-[var(--rm-method-manual-subtle)]',
    icon: 'text-[var(--rm-method-manual)]',
  },
  statement: {
    accent: 'border-t-[var(--rm-method-statement)]',
    tile: 'bg-[var(--rm-method-statement-subtle)] text-[var(--rm-method-statement)]',
    guide: 'border-[var(--rm-method-statement)]/45 bg-[var(--rm-method-statement-subtle)]',
    icon: 'text-[var(--rm-method-statement)]',
  },
}

const MethodTitle: React.FC<{ method: Method; Icon: LucideIcon; title: string }> = ({ method, Icon, title }) => (
  <span className="flex items-center gap-3">
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${METHOD_STYLE[method].tile}`}>
      <Icon aria-hidden="true" className="h-5 w-5" />
    </span>
    <span className="text-base font-bold text-[var(--rm-text-primary)]">{title}</span>
  </span>
)

// 枠の左に出す説明。どんなときに使うかと、登録までの手順だけを書く
const METHOD_GUIDE: Record<Method, { when: string; how: string | { Icon: LucideIcon; text: string }[] }> = {
  receipt: {
    when: 'レシートがあるとき',
    how: [
      { Icon: Camera, text: '撮るか画像を選ぶ' },
      { Icon: ScanText, text: 'AIが内容を読み取る' },
      { Icon: Check, text: '確かめて保存する' },
    ],
  },
  manual: {
    when: 'レシートがないとき',
    how: '日付・店名・品目を自分で入力して登録します。',
  },
  statement: {
    when: 'カード払いをまとめて',
    how: [
      { Icon: Download, text: 'カード会社でCSVを入手' },
      { Icon: FileUp, text: '読み込んで確かめる' },
      { Icon: Check, text: 'まとめて保存する' },
    ],
  },
}

// 説明は横に余裕があるPCだけに出す。手動入力を右に開いている間（widest）は、画面がかなり広いときだけ残す
type GuideWidth = 'wide' | 'widest' | null

const guideGrid = (guide: GuideWidth) =>
  guide === 'wide'
    ? 'xl:grid xl:grid-cols-[15rem_minmax(0,1fr)] 2xl:grid-cols-[16rem_minmax(0,1fr)]'
    : guide === 'widest'
      ? '2xl:grid 2xl:grid-cols-[16rem_minmax(0,1fr)]'
      : ''

/** 枠の左端に付く説明。レシートの控えのように、破線を挟んで本体とつなげる */
const MethodGuide: React.FC<{ method: Method; guide: GuideWidth }> = ({ method, guide }) => {
  if (!guide) return null
  const { when, how } = METHOD_GUIDE[method]
  // 手動入力は枠全体がボタンなので、中に div を置けない
  const Tag = typeof how === 'string' ? 'span' : 'div'
  return (
    <Tag
      className={`hidden flex-col border-r border-dashed p-5 text-left text-[0.9375rem] [word-break:auto-phrase] ${METHOD_STYLE[method].guide} ${
        guide === 'wide' ? 'xl:flex' : '2xl:flex'
      }`}
    >
      <span className="block text-base font-bold text-[var(--rm-text-primary)]">{when}</span>
      {typeof how === 'string' ? (
        <span className="mt-1.5 block leading-relaxed text-[var(--rm-text-secondary)]">{how}</span>
      ) : (
        // 手順の間隔は枠の高さに合わせて広げる（つなぐ線が伸びる）
        <ol className="mt-3.5 flex flex-1 flex-col">
          {how.map(({ Icon, text }, index) => (
            <li
              key={text}
              className={`flex gap-2.5 leading-6 text-[var(--rm-text-secondary)] ${index < how.length - 1 ? 'flex-1' : ''}`}
            >
              <span aria-hidden="true" className={`flex shrink-0 flex-col items-center ${METHOD_STYLE[method].icon}`}>
                <Icon className="my-0.5 h-5 w-5" />
                {index < how.length - 1 && <span className="my-1 min-h-2 flex-1 border-l border-current opacity-40" />}
              </span>
              {text}
            </li>
          ))}
        </ol>
      )}
    </Tag>
  )
}

const cardClass = (method: Method) => `rm-card overflow-hidden border-t-4 ${METHOD_STYLE[method].accent}`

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
  const guide: GuideWidth = !showStart ? null : isManualBeside ? 'widest' : 'wide'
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
      className={`${flow === 'manual' ? 'flex' : 'hidden'} rm-card min-h-0 w-full min-w-0 flex-col overflow-hidden border-t-4 ${METHOD_STYLE.manual.accent} ${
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
          className={`${cardClass('receipt')} ${isReceiptFlow ? 'flex min-h-0 flex-1 flex-col' : guideGrid(guide)}`}
        >
          <MethodGuide method="receipt" guide={guide} />
          <div className={isReceiptFlow ? 'flex min-h-0 flex-1 flex-col' : 'p-4 sm:p-5'}>
            {!isReceiptFlow && (
              <div className="mb-4">
                <MethodTitle method="receipt" Icon={ReceiptText} title="レシート" />
              </div>
            )}
            {receipt}
          </div>
        </section>

        {showStart && (
          <section ref={manualCardRef} data-motion-part="manual-card" className={cardClass('manual')}>
            <button
              type="button"
              onClick={() => toggleManual(!isManual)}
              aria-pressed={isManual}
              aria-label="手動で入力"
              className={`w-full rounded-[inherit] text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${guideGrid(guide)} ${
                isManual ? 'bg-[var(--rm-method-manual-subtle)]' : 'hover:bg-[var(--rm-surface-subtle)]'
              }`}
            >
              <MethodGuide method="manual" guide={guide} />
              {/* 説明を出しても隠しても枠の高さが変わらないよう、PCでは説明の高さに合わせる */}
              <span className="flex items-center gap-3 p-4 sm:p-5 xl:min-h-30">
                <span className="flex-1">
                  <MethodTitle method="manual" Icon={PencilLine} title="手動で入力" />
                </span>
                <ChevronRight aria-hidden="true" className="h-5 w-5 text-[var(--rm-text-muted)]" />
              </span>
            </button>
          </section>
        )}

        {showStart && (
          <section data-motion-part="statement" className={`${cardClass('statement')} ${guideGrid(guide)}`}>
            <MethodGuide method="statement" guide={guide} />
            <div className="p-4 sm:p-5 xl:min-h-46">
              <div className="mb-4">
                <MethodTitle method="statement" Icon={FileSpreadsheet} title="カード明細" />
              </div>
              <CsvFilePicker csv={csv} className="w-full" />
              {csv.presets.length > 0 && (
                <div className="mt-4 border-t border-[var(--rm-border-subtle)] pt-3">
                  <CsvPresetManager csv={csv} />
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {flow === 'csv' && (
        // スマホは画面全体のスクロールに任せ、下のボタンを画面の下端に固定する
        <div
          ref={csvCardRef}
          className={`rm-card flex min-h-0 w-full max-w-[75rem] min-w-0 scroll-mt-3 flex-col border-t-4 ${METHOD_STYLE.statement.accent} lg:flex-1 lg:overflow-hidden`}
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
