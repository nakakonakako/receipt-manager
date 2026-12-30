import type { Session } from '@supabase/supabase-js'

/** デモ中だけ画面に渡す、どこにも送らない仮のログイン情報 */
export const DEMO_SESSION: Session = {
  access_token: 'demo',
  refresh_token: 'demo',
  expires_in: 0,
  token_type: 'bearer',
  user: {
    id: 'demo-user',
    aud: 'demo',
    app_metadata: {},
    user_metadata: {},
    created_at: '',
  },
}
