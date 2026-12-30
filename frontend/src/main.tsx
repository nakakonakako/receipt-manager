import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { AuthProvider } from './contexts/AuthContext'
import { Toaster } from 'sonner'
import { AppUpdatePrompt } from './components/AppUpdatePrompt'
import { getDemoBackend } from './demo/demoMode'
import { isUserInteracting } from './lib/appUpdate'
import { receiptUploaderStateCache } from './features/receipt/hooks/receiptUploaderStateCache'

// Receipt photos and analysis results live only in memory, so a pending
// upload counts as work that an automatic reload must not discard. So does the
// demo, whose records are only in memory.
const isBusy = () => {
  const receipt = receiptUploaderStateCache.getSnapshot()
  return (
    getDemoBackend() !== null ||
    receipt.tasks.length > 0 ||
    receipt.cameraFiles.length > 0 ||
    isUserInteracting(document)
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <Toaster position="top-right" richColors />
      <App />
      <AppUpdatePrompt isBusy={isBusy} />
    </AuthProvider>
  </StrictMode>
)
