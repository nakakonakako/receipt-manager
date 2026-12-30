import React, { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { toast } from 'sonner'

export const Auth: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false)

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
          レシートを記録・管理するためにログインしてください。
        </p>
        <Button
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full bg-[var(--rm-primary)] hover:bg-[var(--rm-primary-hover)] text-white"
        >
          {isLoading ? '処理中...' : 'Googleでログイン'}
        </Button>
        <p className="mt-6 text-left text-xs leading-5 text-[var(--rm-text-secondary)]">
          記録はデータベースに保存し、レシートの読み取りなどにGoogleのAIを使います。
        </p>
        <a
          href="/privacy"
          className="inline-flex min-h-11 items-center text-sm text-[var(--rm-primary)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
        >
          プライバシーポリシー
        </a>
      </div>
    </div>
  )
}
