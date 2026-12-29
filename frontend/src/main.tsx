import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { AuthProvider } from './contexts/AuthContext'
import { Toaster } from 'sonner'
import { AppUpdatePrompt } from './components/AppUpdatePrompt'
import { isUserInteracting } from './lib/appUpdate'
import { receiptUploaderStateCache } from './features/receipt/hooks/receiptUploaderStateCache'

// Receipt photos and analysis results live only in memory, so a pending
// upload counts as work that an automatic reload must not discard.
const isBusy = () => {
  const receipt = receiptUploaderStateCache.getSnapshot()
  return (
    receipt.tasks.length > 0 ||
    receipt.cameraFiles.length > 0 ||
    isUserInteracting(document)
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      {/* 画面上部の切り替えやヘッダーと重ならないよう下に出す。スマホは下部タブバーの上 */}
      <Toaster
        position="bottom-center"
        richColors
        offset={{ bottom: 24 }}
        mobileOffset={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}
      />
      <App />
      <AppUpdatePrompt isBusy={isBusy} />
    </AuthProvider>
  </StrictMode>
)
