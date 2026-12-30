import React, { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export const Auth: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false)
  const { startDemo } = useAuth()

  const handleStartDemo = async () => {
    setIsLoading(true)
    try {
      await startDemo()
    } catch (error) {
      console.error('Failed to start the demo:', error)
      toast.error('デモを開けませんでした。もう一度お試しください。')
      setIsLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setIsLoading(true)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      })

      if (error) throw error
    } catch (error) {
      console.error('Login error:', error)
      toast.error('ログインに失敗しました。もう一度お試しください。')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
      <div className="bg-white p-8 rounded shadow-md text-center max-w-sm w-full">
        <h2 className="text-2xl font-bold mb-6 text-[var(--rm-text-primary)]">
          AI家計簿
        </h2>
        <p className="text-sm text-[var(--rm-text-secondary)] mb-6">
          レシートを撮って家計を記録
        </p>
        <Button
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full bg-[var(--rm-primary)] hover:bg-[var(--rm-primary-hover)] text-white"
        >
          {isLoading ? '処理中...' : 'Googleでログイン'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void handleStartDemo()}
          disabled={isLoading}
          className="mt-3 w-full"
        >
          ログインせずに試す
        </Button>
        <a
          href="/privacy"
          className="mt-4 inline-flex min-h-11 items-center text-sm text-[var(--rm-primary)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
        >
          プライバシーポリシー
        </a>
      </div>
    </div>
  )
}
