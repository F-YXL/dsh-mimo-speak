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
