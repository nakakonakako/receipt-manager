import { useAuth } from '../contexts/AuthContext'
import { toast } from 'sonner'

export const useApiConfig = () => {
  const { session } = useAuth()

  const getHeaders = async () => {
    const token = session?.access_token

    if (!token) {
      toast.error('ログインの有効期限が切れました。再度ログインしてください。')
      return null
    }

    return {
      'x-supabase-token': token,
    }
  }

  return { getHeaders }
}
