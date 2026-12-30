import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import axios from 'axios'
import { createClient } from '@supabase/supabase-js'
import { createDemoBackend } from '../src/demo/demoBackend.ts'
import { createSampleCsv, createSampleReceipts, createSampleStatements, toIsoDate } from '../src/demo/sampleData.ts'
import { EXAMPLE_QUESTIONS } from '../src/features/search/constants/exampleQuestions.ts'

const setup = () => {
  const backend = createDemoBackend(0)
  return {
    api: axios.create({ baseURL: '/api', adapter: backend.apiAdapter }),
    supabase: createClient('http://demo.invalid', 'key', {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: backend.supabaseFetch },
    }),
  }
}

const month = toIsoDate(new Date()).slice(0, 7)

describe('demo sample data', () => {
  it('has records in the current month and none in the future, whatever the date', () => {
    for (const today of [new Date(2026, 0, 1), new Date(2028, 1, 29), new Date(2026, 11, 31)]) {
      for (const rows of [createSampleReceipts(today), createSampleStatements(today)]) {
        assert.ok(rows.some((row) => row.date.startsWith(toIsoDate(today).slice(0, 7))))
        assert.ok(rows.every((row) => row.date <= toIsoDate(today)))
        assert.equal(new Set(rows.map((row) => row.date.slice(0, 7))).size, 6)
      }
    }
  })
})

describe('demo API', () => {
  it('finds statements that are already registered, by count', async () => {
    const { api } = setup()
    const { transactions } = (await api.post('/analyze_csv', { csv_text: createSampleCsv(new Date()) })).data
    const find = async (rows: unknown[]): Promise<boolean[]> =>
      (await api.post('/registered_csv_rows', { transactions: rows })).data.registered
    assert.deepEqual(await find(transactions), [false, false, false, false, false])
    await api.post('/save_csv', { transactions })
    // 同じ買い物が2回あり、登録済みが1件なら、もう1件は新しい
    assert.deepEqual(await find([...transactions, transactions[0]]), [true, true, true, true, true, false])
    assert.deepEqual(await find([{ ...transactions[0], price: 1 }]), [false])
  })

  it('reads, saves, edits, and deletes a receipt in memory', async () => {
    const { api } = setup()
    const load = async () => (await api.get(`/transactions?month=${month}`)).data.receipts
    const before = await load()

    const reading = (await api.post('/analyze', new FormData())).data.receipts[0]
    assert.equal(
      reading.items.reduce((sum: number, item: { price: number }) => sum + item.price, 0),
      reading.total_amount
    )
    await api.post('/save', { ...reading, store_name: '追加した店' })
    const added = (await load()).find((row: { store_name: string }) => row.store_name === '追加した店')
    assert.equal(added.receipt_items.length, 5)

    await api.put(`/receipts/${added.id}`, { ...added, store_name: '直した店' })
    assert.ok((await load()).some((row: { store_name: string }) => row.store_name === '直した店'))
    await api.delete(`/receipts/${added.id}`)
    assert.deepEqual(await load(), before)
  })

  it('imports the sample CSV and edits and deletes a statement', async () => {
    const { api } = setup()
    const { transactions } = (await api.post('/analyze_csv', { csv_text: createSampleCsv(new Date()) })).data
    assert.equal(transactions.length, 5)
    assert.match(transactions[0].date, /^\d{4}-\d{2}-\d{2}$/)
    const load = async () => (await api.get('/transactions?month=')).data.csv_transactions
    const before = (await load()).length
    await api.post('/save_csv', { transactions })
    const rows = await load()
    assert.equal(rows.length, before + 5)
    await api.put(`/csv_transactions/${rows[0].id}`, { ...rows[0], price: 1 })
    assert.equal((await load())[0].price, 1)
    await api.delete(`/csv_transactions/${rows[0].id}`)
    assert.equal((await load()).length, before + 4)
  })

  it('sorts imported payees and keeps a manual choice', async () => {
    const { api } = setup()
    const load = async (): Promise<{ store: string; store_category?: string | null }[]> =>
      (await api.get('/transactions?month=')).data.csv_transactions
    const categoryOf = async (store: string) => (await load()).find((row) => row.store === store)?.store_category
    assert.ok((await load()).every((row) => row.store_category !== undefined))

    const { transactions } = (await api.post('/analyze_csv', { csv_text: createSampleCsv(new Date()) })).data
    await api.post('/save_csv', { transactions })
    assert.equal(await categoryOf('カフェ こかげ'), undefined)
    await api.put('/store_categories', { store: '家電のミナミ', main_category: '住居・家具' })
    assert.deepEqual((await api.post('/sort_stores')).data, { remaining: 0 })
    assert.equal(await categoryOf('カフェ こかげ'), '食費')
    assert.equal(await categoryOf('家電のミナミ'), '住居・家具')
    assert.equal(await categoryOf('さくらマート 駅前店'), '食費')
    // 名前だけで決まらない支払い先は未分類のまま
    assert.equal(await categoryOf('くらし雑貨ノート'), null)
  })

  it('answers only the example questions, from the current records', async () => {
    const { api } = setup()
    const ask = async (query: string, period = '3months', data_type = 'all'): Promise<string> =>
      (await api.post('/search', { query, data_type, period })).data.answer
    for (const question of EXAMPLE_QUESTIONS.slice(0, 2)) assert.match(await ask(question), /¥[\d,]+/)
    assert.match(await ask(EXAMPLE_QUESTIONS[2]), /日用品/)
    assert.match(await ask(EXAMPLE_QUESTIONS[1], '1month'), /存在しません/)
    assert.match(await ask('明日の天気は？'), /次の質問にだけ/)
  })

  it('rejects unknown endpoints instead of sending them', async () => {
    const { api } = setup()
    await assert.rejects(api.get('/unknown'), (error) => axios.isAxiosError(error) && error.response?.status === 404)
  })
})

describe('demo Supabase', () => {
  it('keeps chat history and statement formats, and deletes everything', async () => {
    const { api, supabase } = setup()
    await supabase.from('chat_messages').insert({ role: 'user', content: '1' })
    await supabase.from('chat_messages').insert({ role: 'assistant', content: '2' })
    const chat = await supabase.from('chat_messages').select('*').order('created_at', { ascending: false }).limit(30)
    assert.deepEqual(chat.data?.map((row) => row.content), ['2', '1'])

    const added = await supabase.from('csv_presets').insert([{ name: '追加' }]).select()
    const id = added.data?.[0].id
    await supabase.from('csv_presets').update({ name: '変更' }).eq('id', id)
    const names = async () => (await supabase.from('csv_presets').select('*')).data?.map((row) => row.name)
    assert.deepEqual(await names(), ['見本カード', '変更'])
    await supabase.from('csv_presets').delete().eq('id', id)
    assert.deepEqual(await names(), ['見本カード'])

    assert.equal((await supabase.rpc('delete_my_receipt_data')).error, null)
    assert.deepEqual(await names(), [])
    assert.deepEqual((await api.get(`/transactions?month=${month}`)).data, { receipts: [], csv_transactions: [] })
  })
})
