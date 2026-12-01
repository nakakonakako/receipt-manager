import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, it } from 'node:test'

const SRC = new URL('../src/', import.meta.url).pathname

const sourceFiles = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) return sourceFiles(path)
      return Promise.resolve(/\.(ts|tsx)$/.test(entry.name) ? [path] : [])
    })
  )
  return nested.flat()
}

describe('native browser dialogs', () => {
  it('uses toasts, inline errors, and ConfirmDialog instead of alert/confirm/prompt', async () => {
    const offenders: string[] = []
    for (const file of await sourceFiles(SRC)) {
      const text = await readFile(file, 'utf8')
      if (/(?<![.\w])(?:window\.)?(?:alert|confirm|prompt)\(/.test(text)) offenders.push(file.slice(SRC.length))
    }
    assert.deepEqual(offenders, [])
  })
})
