/**
 * Deterministic stress regressions. These are not performance benchmarks: they
 * prove bounded state and correct cleanup under repeated or oversized input.
 * @module tests/stress
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cachedSpeech, cacheSpeech, clearSpeechCache, speechCacheKey,
} from '../lib/node/client/speech-cache.js'
import { clampText } from '../lib/node/normalize.js'
import {
  createStreamTimeline, disposeStreamTimeline, resetStreamTimeline, streamShouldFeed,
} from '../lib/node/client/stream-dispose.js'

/** Install a fake object-URL pair and return a revocation counter. */
function installUrlHarness() {
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL
  const revoked = []
  let created = 0
  URL.createObjectURL = () => 'blob:stress-' + (++created)
  URL.revokeObjectURL = url => { revoked.push(url) }
  return {
    revoked,
    created: () => created,
    restore: () => {
      URL.createObjectURL = originalCreate
      URL.revokeObjectURL = originalRevoke
    },
  }
}

const signature = {
  voice: 'mimo_default',
  model: 'mimo-v2.5-tts',
  style: '',
  baseUrl: 'https://example.invalid/v1',
  edgeVoice: 'zh-CN-XiaoxiaoNeural',
  maxChars: 120,
}

test('speech cache evicts the oldest entry past the cap and revokes once', () => {
  const urls = installUrlHarness()
  try {
    clearSpeechCache()
    for (let index = 0; index < 61; index += 1) {
      cacheSpeech(speechCacheKey(signature, 'chunk-' + index), { url: 'blob:' + index, engine: 'mimo' })
    }
    assert.equal(cachedSpeech(speechCacheKey(signature, 'chunk-0')), undefined)
    assert.ok(cachedSpeech(speechCacheKey(signature, 'chunk-60')) !== undefined)
    assert.deepEqual(urls.revoked, ['blob:0'])
  } finally {
    clearSpeechCache()
    urls.restore()
  }
})

test('clearSpeechCache is idempotent and revokes each cached URL once', () => {
  const urls = installUrlHarness()
  try {
    clearSpeechCache()
    cacheSpeech(speechCacheKey(signature, 'a'), { url: 'blob:a', engine: 'mimo' })
    cacheSpeech(speechCacheKey(signature, 'b'), { url: 'blob:b', engine: 'edge' })
    clearSpeechCache()
    clearSpeechCache()
    assert.deepEqual(urls.revoked.sort(), ['blob:a', 'blob:b'])
    assert.equal(cachedSpeech(speechCacheKey(signature, 'a')), undefined)
    assert.equal(cachedSpeech(speechCacheKey(signature, 'b')), undefined)
  } finally {
    clearSpeechCache()
    urls.restore()
  }
})

test('oversized text clamps to the configured budget at a sentence boundary', () => {
  const huge = ('这是一段很长的回复。').repeat(20000)
  const clamped = clampText(huge, 120)
  assert.ok(clamped.length <= 120)
  assert.ok(clamped.endsWith('。'))
})

test('stream timeline stays disposed across repeated revive and dispose cycles', () => {
  const timeline = createStreamTimeline()
  for (let index = 0; index < 100; index += 1) {
    disposeStreamTimeline(timeline)
    assert.equal(streamShouldFeed(timeline), false)
    resetStreamTimeline(timeline)
    assert.equal(streamShouldFeed(timeline), true)
  }
  disposeStreamTimeline(timeline)
  assert.equal(streamShouldFeed(timeline), false)
})
