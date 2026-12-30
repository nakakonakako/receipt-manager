/* eslint-disable react-refresh/only-export-components */

import React, { createContext, useContext, useState, useEffect } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { dataCache } from '../lib/dataCache'
import { receiptUploaderStateCache } from '../features/receipt/hooks/receiptUploaderStateCache'
import { getDemoBackend, setDemoBackend } from '../demo/demoMode'
import { DEMO_SESSION } from '../demo/demoSession'
import { logoutLocalSession } from './logoutLocalSession'

type AuthContextType = {
  session: Session | null
  isLoading: boolean
  isDemo: boolean
  startDemo: () => Promise<void>
  /** デモ中はデモを終えてログイン画面に戻る */
  logout: () => Promise<void>
}

/** 利用者が変わったら、画面に残している前の利用者の内容を消す */
const setCacheOwner = (userId: string | null) => {
  receiptUploaderStateCache.setOwner(userId)
  dataCache.setOwner(userId)
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  isLoading: true,
  isDemo: false,
  startDemo: async () => {},
  logout: async () => {},
})

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDemo, setIsDemo] = useState(false)

  useEffect(() => {
    let isActive = true
    let authEventVersion = 0
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventVersion += 1
      // 別のタブでログインしても、デモで読み取り中のレシートは消さない
      if (!getDemoBackend()) setCacheOwner(session?.user.id ?? null)
      setSession(session)
      setIsLoading(false)
    })

    const initialAuthEventVersion = authEventVersion
    void supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!isActive || authEventVersion !== initialAuthEventVersion) return
        setCacheOwner(session?.user.id ?? null)
        setSession(session)
        setIsLoading(false)
      })
      .catch((error: unknown) => {
        if (!isActive || authEventVersion !== initialAuthEventVersion) return
        setCacheOwner(null)
        console.error('Failed to restore authentication session:', error)
        setIsLoading(false)
      })

    return () => {
      isActive = false
      subscription.unsubscribe()
    }
  }, [])

  const startDemo = async () => {
    const { createDemoBackend } = await import('../demo/demoBackend')
    setDemoBackend(createDemoBackend())
    setCacheOwner(DEMO_SESSION.user.id)
    setIsDemo(true)
  }

  const logout = async () => {
    if (isDemo) {
      setDemoBackend(null)
      setCacheOwner(session?.user.id ?? null)
      setIsDemo(false)
      return
    }
    await logoutLocalSession({
      setOwner: setCacheOwner,
      signOut: (options) => supabase.auth.signOut(options),
    })
  }

  return (
    <AuthContext.Provider value={{ session: isDemo ? DEMO_SESSION : session, isLoading, isDemo, startDemo, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  return useContext(AuthContext)
}
