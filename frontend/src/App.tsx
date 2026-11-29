import { ReceiptText } from 'lucide-react'
import { useAuth } from './contexts/AuthContext'
import { Auth } from './components/Auth'
import { MainLayout } from './components/MainLayout'

export const App: React.FC = () => {
  const { session, isLoading, logout } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--rm-canvas)]">
        <div className="flex flex-col items-center gap-3 text-[var(--rm-text-secondary)] font-semibold">
          <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin"></span>
          読み込み中...
        </div>
      </div>
    )
  }

  if (!session) {
    return <Auth />
  }

  const userName = session.user.email?.split('@')[0] || 'ユーザー'

  const accountControls = (
    <div className="flex items-center gap-3 sm:gap-4 shrink-0">
      <div className="text-right flex flex-col justify-center">
        <p className="hidden sm:block text-[10px] text-[var(--rm-text-secondary)] font-medium leading-none mb-0.5">
          ログイン中
        </p>
        <p className="text-xs sm:text-sm text-[var(--rm-text-secondary)] font-medium truncate max-w-[120px] sm:max-w-[260px]">
          <span className="sm:hidden">{userName}</span>
          <span className="hidden sm:inline">{session.user.email}</span>
        </p>
      </div>
      <button
        onClick={logout}
        className="min-h-11 sm:min-h-9 text-xs sm:text-sm px-3 py-2 bg-[var(--rm-surface-muted)] text-[var(--rm-text-secondary)] font-semibold rounded-md hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] transition-colors"
      >
        ログアウト
      </button>
    </div>
  )

  return (
    <div className="bg-[var(--rm-canvas)] h-dvh flex flex-col overflow-hidden">
      <header className="bg-white border-b border-[var(--rm-border-subtle)] shrink-0 z-40 xl:hidden">
        <div className="max-w-4xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-2 shrink-0">
            <ReceiptText aria-hidden="true" className="h-6 w-6 text-[var(--rm-primary)]" />
            <h1 className="text-lg sm:text-xl font-bold text-[var(--rm-text-primary)] tracking-tight">
              AI家計簿
            </h1>
          </div>

          {accountControls}
        </div>
      </header>

      <div className="hidden xl:flex relative w-full max-w-4xl mx-auto px-6 h-14 shrink-0 items-center justify-end">
        <div className="absolute right-full mr-1 w-[180px] px-4 flex items-center gap-2">
          <ReceiptText aria-hidden="true" className="h-6 w-6 text-[var(--rm-primary)]" />
          <h1 className="text-xl font-bold text-[var(--rm-text-primary)] tracking-tight">AI家計簿</h1>
        </div>
        {accountControls}
      </div>

      <main className="flex-1 min-h-0 flex flex-col overflow-hidden w-full">
        <MainLayout key={session.user.id} />
      </main>
    </div>
  )
}
