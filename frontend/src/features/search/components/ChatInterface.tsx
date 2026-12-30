import { Search } from 'lucide-react'
import React, { useState, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef } from 'react'
import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useCacheEntry } from '@/hooks/useCacheEntry'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useAuth } from '@/contexts/AuthContext'
import { type CacheKey, dataCache } from '@/lib/dataCache'
import { supabase } from '@/lib/supabase'
import { searchReceipts } from '../api/searchApi'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { EXAMPLE_QUESTIONS } from '../constants/exampleQuestions'
import { type Message } from '../types'

const DATA_TYPE_OPTIONS = [
  { value: 'all', label: 'すべてのデータ' },
  { value: 'receipt', label: 'レシートのみ' },
  { value: 'log', label: 'カード明細のみ' },
]

const PERIOD_OPTIONS = [
  { value: '3months', label: '過去3ヶ月' },
  { value: '1month', label: '今月のみ' },
  { value: 'all', label: '全期間' },
]

const CHAT_MESSAGES: CacheKey<Message[]> = { id: 'chat-messages', tables: ['chat_messages'] }
const NO_MESSAGES: Message[] = []
// 回答を待つ間に別の画面へ移っても、戻ったときに続きが見える
const setMessages = (updater: (messages: Message[]) => Message[]) => dataCache.update(CHAT_MESSAGES, updater, NO_MESSAGES)

export const ChatInterface: React.FC = () => {
  // PCでは絞り込みと過去の質問を左に出し、会話を広く使う
  const isWide = useMediaQuery('(min-width: 1024px)')
  const { getHeaders } = useApiConfig()
  const { session, isDemo } = useAuth()
  const userId = session?.user?.id

  const conversationRef = useRef<HTMLDivElement>(null)
  const lastMessageRef = useRef<HTMLDivElement>(null)
  const hasSentRef = useRef(false)
  const suggestionsRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState('')
  const messagesEntry = useCacheEntry(CHAT_MESSAGES)
  const messages = messagesEntry?.data ?? NO_MESSAGES
  const [isLoading, setIsLoading] = useState(false)
  const [hasTriedHistory, setHasTriedHistory] = useState(false)
  const isFetchingHistory = !messagesEntry && !hasTriedHistory
  const historyQueries = useMemo(
    () => [...new Set(messages.filter(({ role }) => role === 'user').map(({ content }) => content))],
    [messages]
  )
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [dataType, setDataType] = useState('all')
  const [period, setPeriod] = useState('3months')

  const loadMessages = useEffectEvent(() => {
    if (!userId) return Promise.resolve()
    return dataCache.load(CHAT_MESSAGES, async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30)
      if (error) throw error
      return data.reverse().map(({ role, content }): Message => ({ role: role as Message['role'], content }))
    })
  })
  useEffect(() => {
    loadMessages()
      .catch((error: unknown) => console.error('履歴の取得に失敗しました:', error))
      .finally(() => setHasTriedHistory(true))
    // session は別のタブから戻るたびに作り直される。読んでいる途中で読み直さないよう、利用者が変わったときだけ取得する
  }, [userId])

  // 開いたときは動かさず、最初から最新の会話を表示する。質問を送るまでは、会話が増えても最新に合わせる
  useLayoutEffect(() => {
    const conversation = conversationRef.current
    if (hasSentRef.current || isFetchingHistory || !conversation) return
    conversation.scrollTop = conversation.scrollHeight
  }, [isFetchingHistory, messages])

  // 質問を送ったら一番下へ、回答が届いたら回答の先頭へ動かす（短い回答は全体が見える位置で止まる）
  useEffect(() => {
    const conversation = conversationRef.current
    const lastMessage = lastMessageRef.current
    if (!hasSentRef.current || !conversation || !lastMessage) return
    const isQuestion = messages[messages.length - 1]?.role === 'user'
    conversation.scrollTo({
      top: isQuestion ? conversation.scrollHeight : lastMessage.offsetTop - 12,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }, [messages])

  const handleSend = async () => {
    const headers = await getHeaders()
    if (!headers || !query.trim() || !userId) return

    const currentQuery = query
    const userMessage: Message = { role: 'user', content: currentQuery }

    hasSentRef.current = true
    setMessages((prev) => [...prev, userMessage])
    setQuery('')
    setShowSuggestions(false)
    setIsLoading(true)

    try {
      await supabase.from('chat_messages').insert({
        user_id: userId,
        role: 'user',
        content: currentQuery,
      })

      const answer = await searchReceipts(
        currentQuery,
        dataType,
        period,
        headers
      )
      const assistantMessage: Message = { role: 'assistant', content: answer }

      setMessages((prev) => [...prev, assistantMessage])

      await supabase.from('chat_messages').insert({
        user_id: userId,
        role: 'assistant',
        content: answer,
      })
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined
      if (status === 422) setQuery(currentQuery)
      const errorMessage: Message = {
        role: 'assistant',
        isError: true,
        content:
          status === 413
            ? '送信内容が大きすぎます。質問を短くして再度お試しください。'
            : status === 422
              ? '質問は500文字以内で入力してください。対象データが多い場合は、対象期間を短くして再度お試しください。'
              : '質問の処理に失敗しました。時間をおいて再度お試しください。',
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const filteredSuggestions = historyQueries.filter(
    (q) => q.toLowerCase().includes(query.toLowerCase()) && q !== query
  )

  const exampleQuestions = (
    <ul className="flex flex-wrap justify-center gap-2">
      {EXAMPLE_QUESTIONS.map((example) => (
        <li key={example}>
          <button
            type="button"
            onClick={() => setQuery(example)}
            className="min-h-11 rounded-full border border-[var(--rm-border)] bg-[var(--rm-surface)] px-4 text-sm text-[var(--rm-text-primary)] transition-colors hover:border-[var(--rm-primary)] hover:text-[var(--rm-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:min-h-9"
          >
            {example}
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="flex flex-1 min-h-0 gap-5">
      {isWide && (
        <aside className="rm-card flex w-72 shrink-0 flex-col overflow-hidden">
          <div className="border-b border-[var(--rm-border-subtle)] p-4">
            <h2 className="font-semibold text-[var(--rm-text-primary)]">絞り込み</h2>
            <label
              htmlFor="chat-data-type"
              className="mt-3 block text-xs font-semibold text-[var(--rm-text-secondary)]"
            >
              対象データ
            </label>
            <select
              id="chat-data-type"
              value={dataType}
              onChange={(e) => setDataType(e.target.value)}
              className="rm-field mt-1 w-full px-2 py-2 text-sm font-medium"
            >
              {DATA_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <label
              htmlFor="chat-period"
              className="mt-3 block text-xs font-semibold text-[var(--rm-text-secondary)]"
            >
              対象期間
            </label>
            <select
              id="chat-period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rm-field mt-1 w-full px-2 py-2 text-sm font-medium"
            >
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-h-0 flex-1 flex-col p-4">
            <h2 className="font-semibold text-[var(--rm-text-primary)]">過去の質問</h2>
            {historyQueries.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--rm-text-muted)]">まだ質問はありません。</p>
            ) : (
              <ul className="-mx-2 mt-2 min-h-0 flex-1 divide-y divide-[var(--rm-border-subtle)] overflow-y-auto">
                {[...historyQueries].reverse().map((historyQuery) => (
                  <li key={historyQuery}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(historyQuery)
                        setShowSuggestions(false)
                      }}
                      className="w-full rounded-md px-2 py-2.5 text-left text-sm text-[var(--rm-text-primary)] [overflow-wrap:anywhere] hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                    >
                      {historyQuery}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      )}
    <div className="rm-card flex flex-col flex-1 min-h-0 min-w-0 overflow-hidden relative">
      {isWide && (
        <div className="bg-[var(--rm-surface-muted)] border-b border-[var(--rm-border-subtle)] p-4 text-[var(--rm-text-primary)] font-semibold flex justify-between items-center shrink-0 z-10">
          <span>家計簿AIチャット</span>
        </div>
      )}

      {/* スマホは会話を広く使うため、画面名（下のタブに出ている）と項目名を省き、絞り込みを1段に並べる */}
      {!isWide && (
        <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-[var(--rm-border-subtle)] p-2">
          <select
            value={dataType}
            onChange={(e) => setDataType(e.target.value)}
            aria-label="対象データ"
            className="rm-field w-full min-w-0 px-2"
          >
            {DATA_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="対象期間"
            className="rm-field w-full min-w-0 px-2"
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div
        ref={conversationRef}
        className="flex-1 p-3 sm:p-4 overflow-y-auto rm-scrollbar-stable space-y-3 sm:space-y-5 bg-[var(--rm-surface-subtle)] custom-scrollbar relative"
      >
        {isFetchingHistory ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center h-full text-[var(--rm-text-secondary)] gap-3"
          >
            <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin"></span>
            <span className="font-semibold text-sm">履歴を読み込み中...</span>
          </div>
        ) : messages.length === 0 && !isLoading ? (
          // 何を聞けるかは説明より例で見せる。押すと入力欄に入る
          <div className="flex h-full flex-col items-center justify-center gap-3 text-[var(--rm-text-secondary)]">
            <Search aria-hidden="true" className="h-7 w-7 text-[var(--rm-text-muted)]" />
            <p className="text-center text-sm">レシートとカード明細について質問できます</p>
            {exampleQuestions}
          </div>
        ) : (
          messages.map((msg, index) => (
            <div
              key={index}
              ref={index === messages.length - 1 ? lastMessageRef : undefined}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-[var(--rm-radius-panel)] p-3.5 [overflow-wrap:anywhere] shadow-[var(--rm-shadow-raised)] ${
                  msg.role === 'user'
                    ? 'bg-[var(--rm-primary)] text-white rounded-br-[var(--rm-radius-control)]'
                    : msg.isError
                      ? 'bg-[var(--rm-danger-subtle)] text-[var(--rm-danger)] border border-[var(--rm-danger)] rounded-bl-[var(--rm-radius-control)]'
                      : 'bg-[var(--rm-surface)] text-[var(--rm-text-primary)] border border-[var(--rm-border-subtle)] rounded-bl-[var(--rm-radius-control)]'
                }`}
                role={msg.isError ? 'alert' : undefined}
              >
                {msg.role === 'assistant' && !msg.isError ? (
                  <div className="prose prose-sm max-w-none prose-p:my-2 prose-p:whitespace-pre-line prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-headings:mt-3 prose-headings:mb-1.5 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-p:text-[var(--rm-text-primary)] prose-headings:text-[var(--rm-text-primary)] prose-strong:text-[var(--rm-text-primary)] prose-li:text-[var(--rm-text-primary)] prose-a:text-[var(--rm-primary)] [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeRaw, rehypeSanitize]}
                    >
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <span className="whitespace-pre-wrap font-medium">{msg.content}</span>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div
              role="status"
              aria-label="回答を生成中"
              className="bg-[var(--rm-surface)] border border-[var(--rm-border-subtle)] shadow-[var(--rm-shadow-raised)] rounded-[var(--rm-radius-panel)] rounded-bl-[var(--rm-radius-control)] p-4 flex gap-1.5 items-center"
            >
              <div
                className="w-2 h-2 bg-[var(--rm-text-muted)] rounded-full animate-bounce"
                style={{ animationDelay: '0ms' }}
              ></div>
              <div
                className="w-2 h-2 bg-[var(--rm-text-muted)] rounded-full animate-bounce"
                style={{ animationDelay: '150ms' }}
              ></div>
              <div
                className="w-2 h-2 bg-[var(--rm-text-muted)] rounded-full animate-bounce"
                style={{ animationDelay: '300ms' }}
              ></div>
            </div>
          </div>
        )}
      </div>

      <div className="p-2 sm:p-4 bg-[var(--rm-surface)] border-t border-[var(--rm-border-subtle)] flex flex-col relative shrink-0">
        {showSuggestions && query.trim() && filteredSuggestions.length > 0 && (
          <div
            ref={suggestionsRef}
            onBlurCapture={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                setShowSuggestions(false)
              }
            }}
            className="absolute bottom-full left-0 mb-2 w-full bg-[var(--rm-surface)] border border-[var(--rm-border)] rounded-[var(--rm-radius-panel)] shadow-[var(--rm-shadow-popover)] z-20 max-h-48 overflow-y-auto custom-scrollbar"
          >
            <div className="text-xs text-[var(--rm-text-secondary)] bg-[var(--rm-surface-muted)] px-4 py-2 border-b border-[var(--rm-border-subtle)] font-semibold sticky top-0">
              過去の質問から検索
            </div>
            {filteredSuggestions.map((suggestion, index) => (
              <button
                key={index}
                type="button"
                onClick={() => {
                  setQuery(suggestion)
                  setShowSuggestions(false)
                }}
                className="w-full text-left px-4 py-3 text-sm font-medium text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] border-b border-[var(--rm-border-subtle)] last:border-0 transition-colors"
              >
                <Search aria-hidden="true" className="mr-2 inline h-4 w-4 align-[-2px] text-[var(--rm-text-muted)]" />
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {/* デモが答えられるのは例の質問だけなので、会話が始まっても例を選べるようにする */}
        {isDemo && (
          <div className="mb-2 space-y-2">
            <p className="text-center text-sm text-[var(--rm-text-secondary)]">デモでは例の質問にだけ答えます</p>
            {messages.length > 0 && exampleQuestions}
          </div>
        )}
        <div className="flex gap-2 items-center">
          <div className="flex-1 relative">
            <Input
              placeholder="質問を入力..."
              value={query}
              onChange={(e) => {
                setQuery(Array.from(e.target.value).slice(0, 500).join(''))
                setShowSuggestions(true)
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={(event) => {
                if (
                  event.relatedTarget instanceof Node &&
                  suggestionsRef.current?.contains(event.relatedTarget)
                ) {
                  return
                }
                setTimeout(() => setShowSuggestions(false), 200)
              }}
              onKeyDown={(e) =>
                e.key === 'Enter' && !e.nativeEvent.isComposing && handleSend()
              }
              aria-describedby="chat-query-count"
              className="rm-field h-11 w-full !rounded-[var(--rm-radius-control)] !border-[var(--rm-border)] !bg-[var(--rm-surface-subtle)] !text-[var(--rm-text-primary)] focus:!bg-[var(--rm-surface)] focus:!ring-0 pr-16"
            />
            {/* 文字数は入力欄の右端に重ねる。送信ボタンの高さとそろえるため欄の下には置かない */}
            <span
              id="chat-query-count"
              className={`pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs rm-amount ${
                Array.from(query).length >= 450 ? 'text-[var(--rm-warning)]' : 'text-[var(--rm-text-muted)]'
              }`}
            >
              {Array.from(query).length}/500
            </span>
          </div>
          <Button
            onClick={handleSend}
            disabled={isLoading || !query.trim()}
            className="h-11 !rounded-[var(--rm-radius-control)] !bg-[var(--rm-primary)] hover:!bg-[var(--rm-primary)] !shadow-[var(--rm-shadow-raised)] px-5 font-semibold flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] disabled:!bg-[var(--rm-surface-muted)] disabled:!text-[var(--rm-text-muted)] disabled:!shadow-none"
          >
            送信
          </Button>
        </div>
      </div>
    </div>
    </div>
  )
}
