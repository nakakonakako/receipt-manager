import { useAuth } from './contexts/AuthContext'
import { Auth } from './components/Auth'
import { MainLayout } from './components/MainLayout'
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage'

export const App: React.FC = () => {
  const { session, isLoading, isDemo, logout } = useAuth()

  // ログイン前でも、Googleの審査や初めての人が読めるようにする
  if (window.location.pathname.replace(/\/+$/, '') === '/privacy') {
    return <PrivacyPolicyPage />
  }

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

  return <MainLayout key={session.user.id} email={session.user.email ?? ''} isDemo={isDemo} onLogout={logout} />
}
