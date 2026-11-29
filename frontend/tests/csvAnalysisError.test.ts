import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CSV_AI_RATE_LIMIT_MESSAGE,
  CSV_AI_UNAVAILABLE_MESSAGE,
  CSV_ANALYSIS_FAILED_MESSAGE,
  CSV_MAPPING_REJECTED_MESSAGE,
  csvAnalysisErrorMessage,
} from '../src/features/csv/utils/csvAnalysisError.ts'

describe('CSV analysis error messages', () => {
  it('explains AI limits and outages instead of a generic failure', () => {
    const daily = '本日のAI利用回数の上限に達しました。明日再度お試しください。'
    assert.equal(csvAnalysisErrorMessage(429, daily), daily)
    assert.equal(csvAnalysisErrorMessage(429, 'unexpected <b>detail</b>'), CSV_AI_RATE_LIMIT_MESSAGE)
    assert.equal(csvAnalysisErrorMessage(429, undefined), CSV_AI_RATE_LIMIT_MESSAGE)
    assert.equal(csvAnalysisErrorMessage(503, 'anything'), CSV_AI_UNAVAILABLE_MESSAGE)
    assert.equal(csvAnalysisErrorMessage(422, undefined), CSV_MAPPING_REJECTED_MESSAGE)
    assert.equal(csvAnalysisErrorMessage(500, undefined), CSV_ANALYSIS_FAILED_MESSAGE)
    assert.equal(csvAnalysisErrorMessage(undefined, undefined), CSV_ANALYSIS_FAILED_MESSAGE)
  })
})
