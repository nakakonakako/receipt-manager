import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ChartColumn,
  CircleUser,
  History,
  LogOut,
  MessageSquareText,
  ReceiptText,
  ShieldCheck,
  SquarePlus,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { RegisterPage } from '@/components/RegisterPage'
import { ChatInterface } from '@/features/search/components/ChatInterface'
import { HistoryPage } from '@/features/history/components/HistoryPage'
import { DashboardPage } from '@/features/dashboard/components/DashboardPage'
import { DataDeletionDialog } from '@/features/account/components/DataDeletionDialog'

type TabKey = 'register' | 'chat' | 'history' | 'dashboard'

interface TabDefinition {
  key: TabKey
  label: string
  shortLabel: string
  /** PCのサイドバーで、マウスを置いたときに出す1行の説明 */
  description: string
  Icon: LucideIcon
}

const TABS: TabDefinition[] = [
  {
    key: 'register',
    label: '登録',
    shortLabel: '登録',
    description: 'レシート・手入力・カード明細から支出を登録',
    Icon: SquarePlus,
  },
  {
    key: 'history',
    label: '履歴',
    shortLabel: '履歴',
    description: '登録した支出の確認・検索・編集・削除',
    Icon: History,
  },
  {
    key: 'chat',
    label: 'AIチャット',
    shortLabel: 'チャット',
    description: '支出について文章で質問',
    Icon: MessageSquareText,
  },
  {
    key: 'dashboard',
    label: '統計',
    shortLabel: '統計',
    description: '月ごとの支出をカテゴリ別・店別に表示',
    Icon: ChartColumn,
  },
]

interface MainLayoutProps {
  email: string
  isDemo: boolean
  onLogout: () => void
}

const DEMO_NOTICE = 'デモ：入力した内容は保存されません'

const Brand = () => (
  <span className="flex items-center gap-2">
    <ReceiptText aria-hidden="true" className="h-6 w-6 text-[var(--rm-primary)]" />
    <span className="text-lg font-bold text-[var(--rm-text-primary)]">AI家計簿</span>
  </span>
)

const HINT_DELAY_MS = 300

/** PCのサイドバーの1項目。マウスを置くかキーボードで選ぶと、右に画面の説明を出す */
const SidebarNavItem: React.FC<{ tab: TabDefinition; isActive: boolean; onSelect: () => void }> = ({
  tab: { key, label, description, Icon },
  isActive,
  onSelect,
}) => {
  const [isHintOpen, setIsHintOpen] = useState(false)
  const timerRef = useRef<number | undefined>(undefined)
  const hintId = `nav-hint-${key}`

  // 通り過ぎただけでちらつかないよう、少し待ってから出す
  const openHint = () => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setIsHintOpen(true), HINT_DELAY_MS)
  }
  const closeHint = () => {
    window.clearTimeout(timerRef.current)
    setIsHintOpen(false)
  }

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-current={isActive ? 'page' : undefined}
        aria-describedby={hintId}
        onClick={() => {
          closeHint()
          onSelect()
        }}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') openHint()
        }}
        onPointerLeave={closeHint}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) openHint()
        }}
        onBlur={closeHint}
        onKeyDown={(event) => {
          if (event.key === 'Escape') closeHint()
        }}
        className={`flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
          isActive
            ? 'text-[var(--rm-primary)]'
            : 'text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-text-primary)]'
        }`}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
        {label}
      </button>
      <span
        id={hintId}
        role="tooltip"
        hidden={!isHintOpen}
        className="pointer-events-none absolute left-full top-1/2 z-50 ml-5 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--rm-border)] bg-[var(--rm-surface)] px-3 py-2 text-sm text-[var(--rm-text-primary)] shadow-[var(--rm-shadow-popover)]"
      >
        {description}
      </span>
    </div>
  )
}

/** スマホ用のアカウントメニュー。下部のタブバーは4画面の切り替えだけに使う */
const AccountMenu: React.FC<MainLayoutProps & { onOpenDeletion: () => void }> = ({
  email,
  isDemo,
  onLogout,
  onOpenDeletion,
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setIsOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label="アカウント"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-11 w-11 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
      >
        <CircleUser aria-hidden="true" className="h-6 w-6" />
      </button>
      {isOpen && (
        <div className="absolute right-0 top-12 z-50 w-64 rounded-[var(--rm-radius-panel)] border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] p-2 shadow-[var(--rm-shadow-popover)]">
          {!isDemo && <p className="truncate px-2 py-2 text-sm text-[var(--rm-text-secondary)]">{email}</p>}
          <a
            href="/privacy"
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            プライバシーポリシー
          </a>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false)
              onOpenDeletion()
            }}
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            データの削除
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm font-semibold text-[var(--rm-danger)] hover:bg-[var(--rm-danger-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            {isDemo ? 'デモを終了' : 'ログアウト'}
          </button>
        </div>
      )}
    </div>
  )
}

export const MainLayout: React.FC<MainLayoutProps> = ({ email, isDemo, onLogout }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('register')
  const [isDeletionOpen, setIsDeletionOpen] = useState(false)
  // 全データの削除後に各画面を作り直し、消えたデータの表示を残さない
  const [dataVersion, setDataVersion] = useState(0)
  const closeDeletion = useCallback(() => setIsDeletionOpen(false), [])
  const activeIndex = TABS.findIndex((tab) => tab.key === activeTab)

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--rm-canvas)]">
      {/* PC: 左のサイドバーに画面の切り替えとアカウントを置く */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] lg:flex">
        <div className="px-5 py-5">
          <h1>
            <Brand />
          </h1>
        </div>
        <nav aria-label="メインナビゲーション" className="relative flex flex-1 flex-col gap-1 px-3">
          {/* 選択中の背景は項目の間を滑らせて移す（1項目 44px + 間隔 4px） */}
          <span
            aria-hidden="true"
            className="absolute inset-x-3 top-0 h-11 rounded-md bg-[var(--rm-primary-subtle)] transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{ transform: `translateY(${activeIndex * 48}px)` }}
          />
          {TABS.map((tab) => (
            <SidebarNavItem
              key={tab.key}
              tab={tab}
              isActive={activeTab === tab.key}
              onSelect={() => setActiveTab(tab.key)}
            />
          ))}
        </nav>
        <div className="border-t border-[var(--rm-border-subtle)] px-3 py-3">
          {isDemo ? (
            <p className="rounded-md bg-[var(--rm-primary-subtle)] px-3 py-2 text-sm leading-6 text-[var(--rm-text-primary)] [word-break:auto-phrase]">
              {DEMO_NOTICE}
            </p>
          ) : (
            <p className="truncate px-3 py-1 text-xs text-[var(--rm-text-muted)]" title={email}>
              {email}
            </p>
          )}
          <a
            href="/privacy"
            target="_blank"
            rel="noreferrer"
            className="mt-1 flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            プライバシーポリシー
          </a>
          <button
            type="button"
            onClick={() => setIsDeletionOpen(true)}
            className="mt-1 flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] hover:text-[var(--rm-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <Trash2 aria-hidden="true" className="h-5 w-5" />
            データの削除
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="mt-1 flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <LogOut aria-hidden="true" className="h-5 w-5" />
            {isDemo ? 'デモを終了' : 'ログアウト'}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* スマホ: 上は細いヘッダー、画面の切り替えは下部のタブバー */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] pl-4 pr-2 lg:hidden">
          <h1>
            <Brand />
          </h1>
          <AccountMenu
            email={email}
            isDemo={isDemo}
            onLogout={onLogout}
            onOpenDeletion={() => setIsDeletionOpen(true)}
          />
        </header>
        {isDemo && (
          <p className="shrink-0 bg-[var(--rm-primary-subtle)] px-4 py-1.5 text-center text-sm text-[var(--rm-text-primary)] lg:hidden">
            {DEMO_NOTICE}
          </p>
        )}

        <main
          className={`min-h-0 flex-1 px-3 py-3 sm:px-6 sm:py-5 lg:px-8 lg:py-6 ${
            activeTab === 'chat' ? 'flex flex-col' : 'overflow-y-auto rm-scrollbar-stable'
          }`}
        >
          <div key={dataVersion} className={`mx-auto w-full max-w-screen-2xl ${activeTab === 'chat' ? 'flex min-h-0 flex-1 flex-col' : ''}`}>
            {activeTab === 'register' && <RegisterPage onOpenHistory={() => setActiveTab('history')} />}
            {activeTab === 'history' && <HistoryPage />}
            {activeTab === 'chat' && <ChatInterface />}
            {activeTab === 'dashboard' && <DashboardPage onGoToRegister={() => setActiveTab('register')} />}
          </div>
        </main>

        <nav
          aria-label="メインナビゲーション"
          className="relative grid shrink-0 grid-cols-4 border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <span
            aria-hidden="true"
            className="absolute -top-px left-0 h-0.5 w-1/4 bg-[var(--rm-primary)] transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          />
          {TABS.map(({ key, shortLabel, Icon }) => {
            const isActive = activeTab === key
            return (
              <button
                key={key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(key)}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
                  isActive ? 'text-[var(--rm-primary)]' : 'text-[var(--rm-text-muted)]'
                }`}
              >
                <Icon aria-hidden="true" className="h-6 w-6" strokeWidth={isActive ? 2.25 : 1.75} />
                {shortLabel}
              </button>
            )
          })}
        </nav>
      </div>

      {isDeletionOpen && (
        <DataDeletionDialog
          onClose={closeDeletion}
          onDataDeleted={() => {
            closeDeletion()
            setDataVersion((version) => version + 1)
          }}
          onAccountDeleted={onLogout}
        />
      )}
    </div>
  )
}
