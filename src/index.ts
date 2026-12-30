/**
 * MiMo TTS speech synthesis, Host half.
 *
 * The Host answers the browser's synthesis questions (`/api/mimo-speak/status`,
 * `/synthesize`, `/synthesize-stream`, `/test`, `/summary`) and registers the
 * `mimo-tts-say` agent tool that writes WAV files into the session
 * workspace. The API key never leaves the Host — the browser sends text and
 * receives WAV bytes.
 *
 * Settings are ordinary volatile Config fields, so the settings service
 * projects them into the configuration form the browser half renders on its
 * own Plugins-page card (`plugins.bundle.config`); the automatic card is
 * turned off because this plugin contributes that card itself.
 * @module dsh-mimo-speak
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import { stat } from 'node:fs/promises'
import type { Context, Volatile } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-settings'
import z from '@deepseek-ai/schemastery'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import {
  DEFAULT_BASE_URL, DEFAULT_CHUNK_CHARS, DEFAULT_CLONE_MODEL, DEFAULT_CREDENTIAL_REF, DEFAULT_EDGE_VOICE, DEFAULT_FALLBACK_ENGINE, DEFAULT_HIGHLIGHT, DEFAULT_MAX_CHARS, DEFAULT_MODEL, DEFAULT_MUTE_WHILE_RECORDING, DEFAULT_PROGRESS_BAR, DEFAULT_READ_SCOPE, DEFAULT_TIMEOUT_MS, DEFAULT_VOICE,
  MIMOSPEAK_STATUS_PATH, MIMOSPEAK_SUMMARY_PATH, MIMOSPEAK_SYNTHESIZE_PATH, MIMOSPEAK_SYNTHESIZE_STREAM_PATH, MIMOSPEAK_TEST_PATH,
} from './settings.ts'
import type { FallbackEngine, ReadScope, TtsSummaryResult, TtsErrorBody, TtsStatusView, TtsSynthesizeRequest, TtsTestResult } from './settings.ts'
import { resolveEngineConfig, streamSpeechPcm, synthesizeSpeech, TtsError, withAbortSignal } from './tts.ts'
import { synthesizeEdge } from './edge-tts.ts'
import { summarizeForSpeech } from './summarize.ts'
import { createSayTool } from './tool.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'mimo-speak'

/** Runtime settings projected into the configuration form. */
export interface Config {
  /** Credential reference naming the MiMo API key in the credentials store. */
  apiKeyEnv: Volatile<string | undefined>
  /** Endpoint base; `/chat/completions` is appended. */
  baseUrl: Volatile<string | undefined>
  /** MiMo TTS model id. */
  model: Volatile<string | undefined>
  /** Preset voice name used when no clone sample is configured. */
  voice: Volatile<string | undefined>
  /** Host-local WAV (24 kHz / 16-bit / mono, 5–15 s) used as the voice-clone reference. */
  voiceSamplePath: Volatile<string | undefined>
  /** Default speaking-style phrase (e.g. `开心`, `语速慢`, `东北话`). */
  style: Volatile<string | undefined>
  /** Longest text one synthesis accepts, in characters. */
  maxChars: Volatile<number>
  /** Longest single playback chunk, in characters. */
  chunkChars: Volatile<number>
  /** Upper bound on one upstream round-trip, in milliseconds. */
  timeoutMs: Volatile<number>
  /** Read each newly finalized assistant reply aloud automatically. */
  autoRead: Volatile<boolean>
  /** Fallback engine used when MiMo synthesis fails. */
  fallbackEngine: Volatile<FallbackEngine>
  /** Edge-TTS voice used by the fallback engine. */
  edgeVoice: Volatile<string | undefined>
  /** Which parts of a reply are read aloud. */
  readScope: Volatile<ReadScope>
  /** Highlight the sentence being read inside the message. */
  highlight: Volatile<boolean>
  /** Show the seekable progress bar in the floating player. */
  progressBar: Volatile<boolean>
  muteWhileRecording: Volatile<boolean>
}

export const Config = z.object({
  apiKeyEnv: z.string().role('credential-ref').default(DEFAULT_CREDENTIAL_REF).volatile(),
  baseUrl: z.string().default(DEFAULT_BASE_URL).volatile(),
  model: z.string().default(DEFAULT_MODEL).volatile(),
  voice: z.string().default(DEFAULT_VOICE).volatile(),
  voiceSamplePath: z.string().volatile(),
  style: z.string().volatile(),
  maxChars: z.number().step(1).min(1).default(DEFAULT_MAX_CHARS).volatile(),
  chunkChars: z.number().step(1).min(20).max(1000).default(DEFAULT_CHUNK_CHARS).volatile(),
  timeoutMs: z.number().step(1).min(1).default(DEFAULT_TIMEOUT_MS).volatile(),
  autoRead: z.boolean().default(false).volatile(),
  fallbackEngine: z.union([z.const('none'), z.const('edge')]).default(DEFAULT_FALLBACK_ENGINE).volatile(),
  edgeVoice: z.string().default(DEFAULT_EDGE_VOICE).volatile(),
  readScope: z.union([z.const('text'), z.const('all'), z.const('smart'), z.const('brief')]).default(DEFAULT_READ_SCOPE).volatile(),
  highlight: z.boolean().default(DEFAULT_HIGHLIGHT).volatile(),
  progressBar: z.boolean().default(DEFAULT_PROGRESS_BAR).volatile(),
  muteWhileRecording: z.boolean().default(DEFAULT_MUTE_WHILE_RECORDING).volatile(),
})

/** Narrow shape of the host credentials service used to resolve the key. */
interface CredentialsService {
  resolve(ref: unknown): Promise<{ value?: string } | undefined>
}

/**
 * Read the whole config as one consistent snapshot at operation start. The
 * credential reference resolves through the host credentials service, so the
 * literal key never lives in a configuration file; an absent service, an
 * unknown reference, or a missing value all resolve to an empty key, which
 * the engine reports as `not-configured`.
 */
export async function resolveEngineSnapshot(ctx: Context, config: Config, strict = false): Promise<ReturnType<typeof resolveEngineConfig> & { hostIncompatible?: boolean }> {
  const credentials = (ctx as unknown as { get?(name: string): unknown }).get?.('credentials') as
    | CredentialsService
    | undefined
  const ref = (config.apiKeyEnv.get() ?? '').trim()
  let apiKey = ''
  let hostIncompatible = false
  if (ref !== '' && (credentials === undefined || typeof credentials.resolve !== 'function' || typeof credentialRef !== 'function')) {
    hostIncompatible = true
    if (strict) throw new TtsError('host-incompatible', 'This DSH host does not provide the credentials interface dsh-mimo-speak needs. The plugin stays installed; update DSH or the plugin when convenient.')
  } else if (credentials !== undefined && ref !== '') {
    try {
      const resolved = await credentials.resolve(credentialRef(ref))
      apiKey = (resolved?.value ?? '').trim()
    } catch {
      apiKey = ''
    }
  }
  const engine = resolveEngineConfig({
    apiKey,
    baseUrl: config.baseUrl.get(),
    model: config.model.get(),
    voice: config.voice.get(),
    voiceSamplePath: config.voiceSamplePath.get(),
    style: config.style.get(),
    maxChars: config.maxChars.get(),
    timeoutMs: config.timeoutMs.get(),
  }) as ReturnType<typeof resolveEngineConfig> & { hostIncompatible?: boolean }
  // attach after resolveEngineConfig (it returns a fresh object)
  return Object.assign(engine, hostIncompatible ? { hostIncompatible: true } : {})
}

/**
 * Model that actually reaches MiMo: the clone model whenever a voice sample is
 * configured, because the default TTS model rejects an `audio.voice` Data URI.
 * @param engine - resolved engine configuration.
 * @returns the model id reported to the browser and the agent tool.
 */
function effectiveModelOf(engine: ReturnType<typeof resolveEngineConfig>): string {
  return engine.voiceSamplePath === '' ? engine.model : DEFAULT_CLONE_MODEL
}

/**
 * Structural view of the host `connection` service across DSH releases.
 * DSH 0.2.2 exposes `requestRejection(req)`; DSH 0.2.3 removed it in favour
 * of `admit(request)` (issue #5). The pinned 0.2.2 types declare only the
 * old contract, so both members are optional here and probed at runtime.
 */
interface ConnectionFence {
  admit?(request: {
    headers: IncomingMessage['headers']
    method: string | undefined
    url: string | undefined
    socket: IncomingMessage['socket']
  }): { peer?: unknown; rejection?: number }
  requestRejection?(req: IncomingMessage): number | undefined
}

/**
 * Decide whether the connection fence refuses one request.
 *
 * `admit()` internally reads the `connection.authentication` sub-service
 * through the caller's context, so it must be called on a context that
 * injected that service (`authConnection`); calling it on the plain route
 * context throws in DSH 0.2.3. That service does not exist in DSH 0.2.2, so
 * it cannot join the route registration inject — the routes would never
 * register on the old runtime. Instead a separate inject captures the
 * authentication-scoped context when the runtime provides it, and this
 * function prefers it, falls back to `requestRejection`, and fails closed
 * (503) when neither contract is usable rather than serving an
 * unauthenticated request that spends the operator's API credits.
 *
 * @param connection - connection service from the route context.
 * @param authConnection - connection service from a context that injected
 * `connection.authentication`, when the runtime provides that service.
 * @param req - incoming HTTP request.
 * @returns refusal status, or `undefined` to let the request through.
 */
export function connectionRejection(
  connection: ConnectionFence,
  authConnection: ConnectionFence | undefined,
  req: IncomingMessage,
): number | undefined {
  // Fail closed on every surprise: a malformed admission, an out-of-range
  // status, or a fence that throws must refuse the request, never wave it
  // through to spend the operator's API credits unauthenticated.
  try {
    if (authConnection !== undefined && typeof authConnection.admit === 'function') {
      const admission = authConnection.admit({
        headers: req.headers,
        method: req.method,
        url: req.url,
        socket: req.socket,
      })
      if (admission !== null && typeof admission === 'object') {
        if (typeof admission.rejection === 'number') {
          return isRefusalStatus(admission.rejection) ? admission.rejection : 503
        }
        // Admitted only when the fence positively names a peer; an empty or
        // shapeless result is a contract break, not an admission.
        if (admission.peer !== undefined && admission.peer !== null) return undefined
      }
      return 503
    }
    if (typeof connection.requestRejection === 'function') {
      const rejection = connection.requestRejection(req)
      if (rejection === undefined) return undefined
      return isRefusalStatus(rejection) ? rejection : 503
    }
  } catch {
    return 503
  }
  // DSH 0.2.3 before the authentication scope is ready, or a runtime with
  // neither contract: fail closed instead of throwing or letting it pass.
  return 503
}

/** True when neither fence contract exists (host interface removed/changed). */
export function isHostFenceMissing(connection: ConnectionFence, authConnection: ConnectionFence | undefined): boolean {
  return !(authConnection !== undefined && typeof authConnection.admit === 'function')
    && typeof connection.requestRejection !== 'function'
}

/** A fence refusal must be a real error status; anything else is malformed. */
function isRefusalStatus(status: unknown): status is number {
  return typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599
}

/**
 * Host registration: the settings presentation policy, the agent tool, and
 * the Web routes.
 * @param ctx - plugin context; the routes appear when `webServer` and
 * `connection` exist (Web and Desktop GUI compositions).
 * @param config - live volatile settings.
 */
export function apply(ctx: Context, config: Config): void {
  // This plugin contributes its own Plugins-page configuration card
  // (`plugins.bundle.config`); automatic page generation is off so the
  // namespace does not get a duplicate auto page.
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })

  // Agent tool: text → WAV in the session workspace. Only compositions that
  // expose a `tools` service (chat / agent sessions) get it; the browser half
  // and pure web compositions simply never enter this callback.
  ctx.inject(['tools'], (child) => {
    child.effect(() => {
      const tools = (child as unknown as { tools?: { register?(tool: unknown): unknown } }).tools
      // 没有 tools 服务（纯 Web 组合）时什么都不注册，但 effect 仍要返回一个清理函数
      if (typeof tools?.register !== 'function') return () => {}
      const dispose = tools.register(createSayTool({
        synthesize: async (request) => {
          const engine = await resolveEngineSnapshot(ctx, config, true)
          const wav = await synthesizeSpeech(engine, request)
          const style = (request.style ?? '').trim() || engine.style
          const voice = (request.voice ?? '').trim() || engine.voice
          return { wav, model: effectiveModelOf(engine), style, voice }
        },
        log: message => console.info(message),
      }))
      return () => {
        if (typeof dispose === 'function') (dispose as () => void)()
      }
    }, 'dsh-mimo-speak: say tool')
  })

  // DSH 0.2.3: `connection.admit()` reads the `connection.authentication`
  // sub-service through the caller's context, so capture a context that
  // injected it for the fence below. This stays a separate inject because
  // DSH 0.2.2 has no such service: adding it to the route inject would keep
  // the routes from ever registering there. On 0.2.2 this callback simply
  // never runs and the fence uses `requestRejection` as before.
  let authChild: Context | undefined
  ctx.inject(['connection', 'connection.authentication'], (child) => {
    authChild = child
    child.effect(() => () => {
      if (authChild === child) authChild = undefined
    }, 'dsh-mimo-speak: connection authentication scope')
  })

  ctx.inject(['webServer', 'connection'], (child) => {
    const fence = (req: IncomingMessage, res: ServerResponse): boolean => {
      // The configured Host/Origin fence plus browser authentication: an
      // unauthenticated LAN request must not spend the operator's API credits.
      const rejection = connectionRejection(
        child.connection as unknown as ConnectionFence,
        authChild?.connection as unknown as ConnectionFence | undefined,
        req,
      )
      if (rejection === undefined) return false
      if (rejection === 503 && isHostFenceMissing(child.connection as unknown as ConnectionFence, authChild?.connection as unknown as ConnectionFence | undefined)) {
        sendJson(res, 503, { error: { code: 'host-incompatible', message: 'This DSH host does not provide the connection fence interface dsh-mimo-speak needs. The plugin stays installed; update DSH or the plugin when convenient.' } })
        return true
      }
      res.statusCode = rejection
      res.end()
      return true
    }
    const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
      const bytes = Buffer.from(JSON.stringify(body), 'utf8')
      res.statusCode = status
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      res.end(bytes)
    }
    const sendError = (res: ServerResponse, status: number, body: TtsErrorBody): void => {
      sendJson(res, status, body)
    }
    /**
     * Last-resort catch for every route handler: an async failure (including
     * a client that disconnects mid-response) must end the response, never
     * surface as an unhandled rejection inside the host process.
     */
    const guarded = (
      handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
    ) => (req: IncomingMessage, res: ServerResponse): void => {
      void handler(req, res).catch((error: unknown) => {
        try {
          if (res.writableEnded || res.destroyed) return
          if (!res.headersSent && error instanceof TtsError) {
            sendError(res, errorStatusOf(error), errorBodyOf(error))
          } else if (!res.headersSent) {
            sendError(res, 500, { error: { code: 'upstream-error', message: 'Internal error.' } })
          } else {
            res.end()
          }
        } catch {
          // The socket is already gone; there is nobody left to answer.
        }
      })
    }
    /**
     * POST routes speak JSON only. Refusing other content types keeps a
     * cross-origin form post (which cannot set `application/json` without a
     * CORS preflight) from reaching the fence's authenticated routes at all.
     */
    const refuseNonJson = (req: IncomingMessage, res: ServerResponse): boolean => {
      const mediaType = (req.headers['content-type'] ?? '').split(';', 1)[0]?.trim().toLowerCase()
      if (mediaType === 'application/json') return false
      sendError(res, 415, { error: { code: 'bad-request', message: 'Content-Type must be application/json.' } })
      return true
    }
    const errorStatusOf = (failure: TtsError): number => failure.code === 'not-configured' || failure.code === 'host-incompatible' ? 503
      : failure.code === 'bad-request' || failure.code === 'text-too-long' ? 400
        : failure.code === 'timeout' ? 504
          : 502
    const errorBodyOf = (failure: TtsError): TtsErrorBody => ({
      error: {
        code: failure.code,
        message: failure.message,
        ...(failure.upstreamStatus === undefined ? {} : { upstreamStatus: failure.upstreamStatus }),
        ...(failure.upstreamParam === undefined ? {} : { param: failure.upstreamParam }),
      },
    })
    const toFailure = (error: unknown): TtsError => error instanceof TtsError
      ? error
      : new TtsError('upstream-error', error instanceof Error ? error.message : String(error))
    const readRequest = (parsed: Record<string, unknown>): TtsSynthesizeRequest | undefined => {
      const request = parsed as Partial<TtsSynthesizeRequest>
      if (typeof request.text !== 'string' || request.text.trim() === '') return undefined
      return {
        text: request.text,
        style: typeof request.style === 'string' ? request.style : undefined,
        voice: typeof request.voice === 'string' ? request.voice : undefined,
      }
    }
    /** Try Edge TTS once, when configured, and stream the result as MP3. */
    const tryEdgeFallback = async (res: ServerResponse, request: TtsSynthesizeRequest, engine: ReturnType<typeof resolveEngineConfig>, primaryFailure: TtsError): Promise<boolean> => {
      if (config.fallbackEngine.get() !== 'edge') return false
      if (primaryFailure.code === 'bad-request' || primaryFailure.code === 'text-too-long') return false
      try {
        const mp3 = await synthesizeEdge(request.text, config.edgeVoice.get(), engine.timeoutMs)
        res.statusCode = 200
        res.setHeader('content-type', 'audio/mpeg')
        res.setHeader('cache-control', 'no-store')
        res.end(Buffer.from(mp3))
        return true
      } catch (edgeError) {
        const edgeFailure = toFailure(edgeError)
        sendError(res, errorStatusOf(edgeFailure), errorBodyOf(new TtsError(
          edgeFailure.code,
          `MiMo failed (${primaryFailure.message}); Edge fallback also failed (${edgeFailure.message}).`,
        )))
        return true
      }
    }

    child.effect(() => child.webServer.register({
      kind: 'exact',
      path: MIMOSPEAK_STATUS_PATH,
      handler: guarded(async (req, res) => {
        if (fence(req, res)) return
        if (req.method !== 'GET') {
          sendError(res, 405, { error: { code: 'bad-request', message: 'GET only.' } })
          return
        }
        const engine = await resolveEngineSnapshot(ctx, config)
        const hasVoiceSample = engine.voiceSamplePath !== ''
          ? await stat(engine.voiceSamplePath).then(value => value.isFile(), () => false)
          : false
        const status: TtsStatusView = {
          configured: engine.apiKey !== '',
          ...(engine.hostIncompatible ? { hostIncompatible: true } : {}),
          model: effectiveModelOf(engine),
          voice: engine.voice,
          hasVoiceSample,
          baseUrl: engine.baseUrl,
          autoRead: config.autoRead.get() === true,
          maxChars: config.maxChars.get(),
          chunkChars: config.chunkChars.get(),
          fallbackEngine: config.fallbackEngine.get(),
          edgeVoice: config.edgeVoice.get() ?? DEFAULT_EDGE_VOICE,
          readScope: config.readScope.get(),
          highlight: config.highlight.get() !== false,
          progressBar: config.progressBar.get() === true,
          muteWhileRecording: config.muteWhileRecording.get() === true,
        }
        sendJson(res, 200, status)
      }),
    }), `dsh-mimo-speak: GET ${MIMOSPEAK_STATUS_PATH}`)

    child.effect(() => child.webServer.register({
      kind: 'exact',
      path: MIMOSPEAK_SYNTHESIZE_PATH,
      handler: guarded(async (req, res) => {
        if (fence(req, res)) return
        if (req.method !== 'POST') {
          sendError(res, 405, { error: { code: 'bad-request', message: 'POST only.' } })
          return
        }
        if (refuseNonJson(req, res)) return
        const parsed = await readJsonBody(req)
        if (parsed === undefined) {
          sendError(res, 400, { error: { code: 'bad-request', message: 'Request body is not a JSON object.' } })
          return
        }
        const request = readRequest(parsed)
        if (request === undefined) {
          sendError(res, 400, { error: { code: 'bad-request', message: 'A non-empty `text` string is required.' } })
          return
        }
        const engine = await resolveEngineSnapshot(ctx, config, true)
        try {
          const wav = await synthesizeSpeech(engine, request)
          res.statusCode = 200
          res.setHeader('content-type', 'audio/wav')
          res.setHeader('cache-control', 'no-store')
          res.end(Buffer.from(wav))
        } catch (error) {
          const failure = toFailure(error)
          if (await tryEdgeFallback(res, request, engine, failure)) return
          sendError(res, errorStatusOf(failure), errorBodyOf(failure))
        }
      }),
    }), `dsh-mimo-speak: POST ${MIMOSPEAK_SYNTHESIZE_PATH}`)

    // Stream one text as raw PCM chunks (SSE). The browser plays the first
    // chunk as soon as it arrives instead of waiting for the whole utterance.
    child.effect(() => child.webServer.register({
      kind: 'exact',
      path: MIMOSPEAK_SYNTHESIZE_STREAM_PATH,
      handler: guarded(async (req, res) => {
        if (fence(req, res)) return
        if (req.method !== 'POST') {
          sendError(res, 405, { error: { code: 'bad-request', message: 'POST only.' } })
          return
        }
        if (refuseNonJson(req, res)) return
        const parsed = await readJsonBody(req)
        if (parsed === undefined) {
          sendError(res, 400, { error: { code: 'bad-request', message: 'Request body is not a JSON object.' } })
          return
        }
        const request = readRequest(parsed)
        if (request === undefined) {
          sendError(res, 400, { error: { code: 'bad-request', message: 'A non-empty `text` string is required.' } })
          return
        }
        const engine = await resolveEngineSnapshot(ctx, config, true)
        const abort = responseAbortSignal(res, engine.timeoutMs)
        res.statusCode = 200
        res.setHeader('content-type', 'text/event-stream; charset=utf-8')
        res.setHeader('cache-control', 'no-store')
        res.setHeader('connection', 'keep-alive')
        res.flushHeaders?.()
        const emit = (payload: unknown): void => {
          if (res.writableEnded || res.destroyed) return
          res.write(`data: ${JSON.stringify(payload)}\n\n`)
        }
        try {
          const stats = await streamSpeechPcm(engine, request, undefined, (pcm) => {
            emit({ pcm: Buffer.from(pcm).toString('base64') })
          }, abort.signal)
          emit({ done: true, firstChunkMs: stats.firstChunkMs, chunks: stats.chunks })
          res.end()
        } catch (error) {
          const failure = toFailure(error)
          emit({ error: errorBodyOf(failure).error })
          res.end()
        } finally {
          abort.dispose()
        }
      }),
    }), `dsh-mimo-speak: POST ${MIMOSPEAK_SYNTHESIZE_STREAM_PATH}`)

    // Spoken summary for the brief read scope: one short model-written
    // sentence-group instead of a mechanical sentence pick. Best effort — the
    // client keeps its offline extractive fallback when this route says no.
    child.effect(() => child.webServer.register({
      kind: 'exact',
      path: MIMOSPEAK_SUMMARY_PATH,
      handler: guarded(async (req, res) => {
        if (fence(req, res)) return
        if (req.method !== 'POST') {
          sendError(res, 405, { error: { code: 'bad-request', message: 'POST only.' } })
          return
        }
        if (refuseNonJson(req, res)) return
        const parsed = await readJsonBody(req)
        if (parsed === undefined) {
          sendError(res, 400, { error: { code: 'bad-request', message: 'Request body is not a JSON object.' } })
          return
        }
        const text = typeof (parsed as { text?: unknown }).text === 'string'
          ? (parsed as { text: string }).text
          : ''
        if (text.trim() === '') {
          sendError(res, 400, { error: { code: 'bad-request', message: 'A non-empty `text` string is required.' } })
          return
        }
        const abort = responseAbortSignal(res, config.timeoutMs.get())
        try {
          const summary = await summarizeForSpeech(ctx, text, abort.signal)
          if (summary === undefined) {
            sendError(res, 503, errorBodyOf(new TtsError('not-configured', 'No model is available to summarize; the client falls back to the offline brief.')))
            return
          }
          const body: TtsSummaryResult = { summary }
          sendJson(res, 200, body)
        } finally {
          abort.dispose()
        }
      }),
    }), `dsh-mimo-speak: POST ${MIMOSPEAK_SUMMARY_PATH}`)

    // Health check: speak a fixed sentence with the live configuration and
    // report which engine answered and how long the first audio took.
    child.effect(() => child.webServer.register({
      kind: 'exact',
      path: MIMOSPEAK_TEST_PATH,
      handler: guarded(async (req, res) => {
        if (fence(req, res)) return
        if (req.method !== 'POST') {
          sendError(res, 405, { error: { code: 'bad-request', message: 'POST only.' } })
          return
        }
        if (refuseNonJson(req, res)) return
        const engine = await resolveEngineSnapshot(ctx, config, true)
        const probe: TtsSynthesizeRequest = { text: '你好，这是连接测试。' }
        const startedAt = Date.now()
        try {
          const wav = await synthesizeSpeech(engine, probe)
          const result: TtsTestResult = {
            ok: true,
            engine: 'mimo',
            latencyMs: Date.now() - startedAt,
            audioBytes: wav.length,
            voice: engine.voice,
            model: effectiveModelOf(engine),
          }
          sendJson(res, 200, result)
        } catch (error) {
          const failure = toFailure(error)
          if (config.fallbackEngine.get() === 'edge') {
            try {
              const mp3 = await synthesizeEdge(probe.text, config.edgeVoice.get(), engine.timeoutMs)
              const result: TtsTestResult = {
                ok: true,
                engine: 'edge',
                latencyMs: Date.now() - startedAt,
                audioBytes: mp3.length,
                voice: config.edgeVoice.get() ?? DEFAULT_EDGE_VOICE,
              }
              sendJson(res, 200, result)
              return
            } catch (edgeError) {
              const edgeFailure = toFailure(edgeError)
              sendError(res, errorStatusOf(edgeFailure), errorBodyOf(new TtsError(
                edgeFailure.code,
                `MiMo failed (${failure.message}); Edge fallback also failed (${edgeFailure.message}).`,
              )))
              return
            }
          }
          sendError(res, errorStatusOf(failure), errorBodyOf(failure))
        }
      }),
    }), `dsh-mimo-speak: POST ${MIMOSPEAK_TEST_PATH}`)
  })
}

/** JSON body size limit; settings and one speak request are small. */
const MAX_BODY_BYTES = 1024 * 1024

/**
 * Build one abort signal for a response that closes early or runs past its
 * configured budget.
 */
function responseAbortSignal(res: ServerResponse, timeoutMs: number): { signal: AbortSignal, dispose: () => void } {
  const controller = new AbortController()
  const onClose = (): void => {
    if (!res.writableEnded) controller.abort()
  }
  res.once('close', onClose)
  const combined = withAbortSignal(timeoutMs, controller.signal)
  return {
    signal: combined.signal,
    dispose: () => {
      res.off('close', onClose)
      combined.dispose()
    },
  }
}

/**
 * Read one JSON object request body under the size limit.
 * @param req - inbound request.
 * @returns the parsed object, or undefined when the body is absent, oversized,
 * malformed, or not a JSON object.
 */
async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = chunk as Buffer
    size += buffer.length
    if (size > MAX_BODY_BYTES) return undefined
    chunks.push(buffer)
  }
  if (chunks.length === 0) return undefined
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : undefined
  } catch {
    return undefined
  }
}
