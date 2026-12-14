import test from 'node:test'
import assert from 'node:assert/strict'
import { Context, Service } from '@deepseek-ai/cordis'
import { apply, Config, connectionRejection } from '../lib/node/index.js'

/**
 * Regression tests for issue #5: DSH 0.2.3 removed
 * `connection.requestRejection()` in favour of `connection.admit()`, and
 * `admit()` reads the `connection.authentication` sub-service through the
 * caller's context. DSH 0.2.2 has neither `admit()` nor that service, so
 * one build must serve both runtimes.
 */

const req = (headers = { host: 'localhost' }) => ({
  method: 'GET',
  url: '/api/mimo-speak/status',
  headers,
  socket: { destroyed: false },
})

test('connectionRejection prefers admit() on the authentication scope', () => {
  let seen
  const auth = { admit: (r) => { seen = r; return { peer: {} } } }
  const plain = { requestRejection: () => 403 }
  assert.equal(connectionRejection(plain, auth, req()), undefined)
  assert.equal(seen.method, 'GET')
  assert.equal(seen.url, '/api/mimo-speak/status')
  assert.deepEqual(seen.headers, { host: 'localhost' })
  assert.equal(seen.socket.destroyed, false)
})

test('connectionRejection honours admit() refusals', () => {
  assert.equal(connectionRejection({}, { admit: () => ({ rejection: 401 }) }, req()), 401)
  assert.equal(connectionRejection({}, { admit: () => ({ rejection: 403 }) }, req()), 403)
})

test('connectionRejection falls back to requestRejection on DSH 0.2.2', () => {
  assert.equal(connectionRejection({ requestRejection: () => undefined }, undefined, req()), undefined)
  assert.equal(connectionRejection({ requestRejection: () => 403 }, undefined, req()), 403)
})

test('connectionRejection fails closed when neither contract is usable', () => {
  // DSH 0.2.3 shape (admit exists) but the authentication scope is not ready:
  // admit() must not be called from the plain context (it would throw), and
  // the request must not pass unauthenticated.
  assert.equal(connectionRejection({ admit: () => ({ peer: {} }) }, undefined, req()), 503)
  assert.equal(connectionRejection({}, undefined, req()), 503)
})

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function mockWebServer(routes) {
  return {
    register(route) {
      routes.set(route.path, route.handler)
      return () => routes.delete(route.path)
    },
  }
}

async function callStatus(routes, headers) {
  const handler = routes.get('/api/mimo-speak/status')
  assert.ok(handler, 'status route registered')
  const res = {
    statusCode: 200,
    body: undefined,
    setHeader() {},
    end(body) { this.body = body },
    writeHead(status) { this.statusCode = status },
    write() {},
  }
  handler(req(headers), res)
  await sleep(50)
  return res
}

test('routes register and fence works on a DSH 0.2.2-shaped host', async () => {
  const ctx = new Context()
  const routes = new Map()
  class Connection022 extends Service {
    constructor(c) { super(c, 'connection') }
    requestRejection(r) { return r.headers['x-reject'] ? 403 : undefined }
  }
  ctx.plugin({ apply(c) { c.provide('webServer', mockWebServer(routes)); new Connection022(c) } })
  ctx.plugin({ apply(c) { apply(c, Config({})) } })
  await sleep(100)
  assert.ok(routes.size >= 4, 'routes registered without connection.authentication')
  assert.equal((await callStatus(routes, { host: 'localhost' })).statusCode, 200)
  assert.equal((await callStatus(routes, { host: 'localhost', 'x-reject': '1' })).statusCode, 403)
})

test('routes register and fence works on a DSH 0.2.3-shaped host', async () => {
  const ctx = new Context()
  const routes = new Map()
  class Authentication extends Service {
    constructor(c) { super(c, 'connection.authentication') }
    authenticate(r) {
      return r.headers['x-auth'] === 'ok' ? { peer: {} } : { rejection: 401 }
    }
  }
  class Connection023 extends Service {
    constructor(c) {
      super(c, 'connection')
      this.authentication = c['connection.authentication']
    }
    admit(r) {
      if (r.headers.host !== 'localhost') return { rejection: 403 }
      return this.authentication.authenticate(r)
    }
  }
  ctx.plugin({
    apply(c) {
      c.provide('webServer', mockWebServer(routes))
      new Authentication(c)
      c.inject(['connection.authentication'], (cc) => { new Connection023(cc) })
    },
  })
  ctx.plugin({ apply(c) { apply(c, Config({})) } })
  await sleep(150)
  assert.ok(routes.size >= 4, 'routes registered')
  assert.equal((await callStatus(routes, { host: 'localhost', 'x-auth': 'ok' })).statusCode, 200)
  assert.equal((await callStatus(routes, { host: 'localhost' })).statusCode, 401)
  assert.equal((await callStatus(routes, { host: 'evil.example', 'x-auth': 'ok' })).statusCode, 403)
})

test('connectionRejection fails closed on malformed admit() results', () => {
  const malformed = [
    undefined,
    null,
    {},
    { peer: undefined },
    { peer: null },
    { rejection: '401' },
    { rejection: Number.NaN },
    { rejection: 200 },
    { rejection: 99 },
    { rejection: 600 },
    { rejection: 401.5 },
  ]
  for (const admission of malformed) {
    assert.equal(
      connectionRejection({}, { admit: () => admission }, req()),
      503,
      `admission ${JSON.stringify(admission)} must refuse`,
    )
  }
  // A refusal wins even when a peer is also present.
  assert.equal(connectionRejection({}, { admit: () => ({ peer: {}, rejection: 403 }) }, req()), 403)
})

test('connectionRejection fails closed when the fence throws or lies', () => {
  assert.equal(connectionRejection({}, { admit: () => { throw new Error('boom') } }, req()), 503)
  assert.equal(connectionRejection({ requestRejection: () => { throw new Error('boom') } }, undefined, req()), 503)
  for (const lie of [null, '403', 200, 0, Number.NaN]) {
    assert.equal(
      connectionRejection({ requestRejection: () => lie }, undefined, req()),
      503,
      `requestRejection returning ${String(lie)} must refuse`,
    )
  }
})

async function callRoute(routes, path, request) {
  const handler = routes.get(path)
  assert.ok(handler, `${path} route registered`)
  const res = {
    statusCode: 200,
    body: undefined,
    headersSent: false,
    writableEnded: false,
    destroyed: false,
    setHeader() {},
    end(body) { this.body = body; this.writableEnded = true },
    writeHead(status) { this.statusCode = status; this.headersSent = true },
    write() {},
    once() {},
    off() {},
  }
  handler(request, res)
  await sleep(50)
  return res
}

const jsonBody = (text) => ({
  [Symbol.asyncIterator]: async function* () { yield Buffer.from(text) },
})

async function host022() {
  const ctx = new Context()
  const routes = new Map()
  class Connection022 extends Service {
    constructor(c) { super(c, 'connection') }
    requestRejection() { return undefined }
  }
  ctx.plugin({ apply(c) { c.provide('webServer', mockWebServer(routes)); new Connection022(c) } })
  ctx.plugin({ apply(c) { apply(c, Config({})) } })
  await sleep(100)
  return routes
}

test('POST routes refuse non-JSON content types with 415', async () => {
  const routes = await host022()
  const base = { method: 'POST', url: '/api/mimo-speak/synthesize', socket: { destroyed: false } }
  const noType = await callRoute(routes, '/api/mimo-speak/synthesize', {
    ...base, headers: { host: 'localhost' }, ...jsonBody('{}'),
  })
  assert.equal(noType.statusCode, 415)
  const formType = await callRoute(routes, '/api/mimo-speak/synthesize', {
    ...base, headers: { host: 'localhost', 'content-type': 'text/plain' }, ...jsonBody('{}'),
  })
  assert.equal(formType.statusCode, 415)
  // A JSON content type (parameters included) passes the gate and reaches
  // body validation instead.
  const json = await callRoute(routes, '/api/mimo-speak/synthesize', {
    ...base, headers: { host: 'localhost', 'content-type': 'application/json; charset=utf-8' }, ...jsonBody('{}'),
  })
  assert.equal(json.statusCode, 400)
})

test('a handler failure ends the response with 500 instead of rejecting', async () => {
  const routes = await host022()
  // A request that is not an async iterable makes the body reader throw;
  // the guarded wrapper must answer 500 rather than leak the rejection
  // into the host process.
  const res = await callRoute(routes, '/api/mimo-speak/synthesize', {
    method: 'POST',
    url: '/api/mimo-speak/synthesize',
    headers: { host: 'localhost', 'content-type': 'application/json' },
    socket: { destroyed: false },
  })
  assert.equal(res.statusCode, 500)
  assert.equal(res.writableEnded, true)
})
