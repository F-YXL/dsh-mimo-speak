import test from 'node:test'
import assert from 'node:assert/strict'
import { isHostFenceMissing, resolveEngineSnapshot, Config } from '../lib/node/index.js'

test('fence missing only when neither contract exists', () => {
  assert.equal(isHostFenceMissing({}, undefined), true)
  assert.equal(isHostFenceMissing({ requestRejection: () => undefined }, undefined), false)
  assert.equal(isHostFenceMissing({}, { admit: () => ({ peer: {} }) }), false)
})

test('credentials service missing degrades with host-incompatible, not not-configured', async () => {
  const ctx = { get: () => undefined }
  const snap = await resolveEngineSnapshot(ctx, Config({}))
  assert.equal(snap.hostIncompatible, true)
  await assert.rejects(
    () => resolveEngineSnapshot(ctx, Config({}), true),
    err => err.code === 'host-incompatible',
  )
})

test('credentials present but empty value stays not-configured path', async () => {
  const ctx = { get: () => ({ resolve: async () => undefined }) }
  const snap = await resolveEngineSnapshot(ctx, Config({}), true)
  assert.equal(snap.apiKey, '')
  assert.equal(snap.hostIncompatible, undefined)
})
