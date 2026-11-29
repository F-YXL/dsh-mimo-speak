import test from 'node:test'
import assert from 'node:assert/strict'
import { playerPanelVisible } from '../lib/node/client/panel-visibility.js'

const base = { progressBar: false, panelOpen: true, hasAudio: true, loading: false }

test('progress bar off never shows the floating panel', () => {
  assert.equal(playerPanelVisible(base), false)
})

test('progress bar off never shows the floating panel while synthesizing', () => {
  assert.equal(playerPanelVisible({ ...base, hasAudio: false, loading: true }), false)
})

test('progress bar on shows the panel only after the reader opens it', () => {
  assert.equal(playerPanelVisible({ ...base, progressBar: true }), true)
  assert.equal(playerPanelVisible({ ...base, progressBar: true, panelOpen: false }), false)
})

test('progress bar on stays hidden until audio exists or synthesis starts', () => {
  assert.equal(playerPanelVisible({ ...base, progressBar: true, hasAudio: false, loading: false }), false)
})
