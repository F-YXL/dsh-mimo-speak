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
import type { IncomingMessage } from 'node:http';
import type { Context, Volatile } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import type { FallbackEngine, ReadScope } from './settings.ts';
import { resolveEngineConfig } from './tts.ts';
/** Cordis plugin name used by loader diagnostics. */
export declare const name = "mimo-speak";
/** Runtime settings projected into the configuration form. */
export interface Config {
    /** Credential reference naming the MiMo API key in the credentials store. */
    apiKeyEnv: Volatile<string | undefined>;
    /** Endpoint base; `/chat/completions` is appended. */
    baseUrl: Volatile<string | undefined>;
    /** MiMo TTS model id. */
    model: Volatile<string | undefined>;
    /** Preset voice name used when no clone sample is configured. */
    voice: Volatile<string | undefined>;
    /** Host-local WAV (24 kHz / 16-bit / mono, 5–15 s) used as the voice-clone reference. */
    voiceSamplePath: Volatile<string | undefined>;
    /** Default speaking-style phrase (e.g. `开心`, `语速慢`, `东北话`). */
    style: Volatile<string | undefined>;
    /** Longest text one synthesis accepts, in characters. */
    maxChars: Volatile<number>;
    /** Longest single playback chunk, in characters. */
    chunkChars: Volatile<number>;
    /** Upper bound on one upstream round-trip, in milliseconds. */
    timeoutMs: Volatile<number>;
    /** Read each newly finalized assistant reply aloud automatically. */
    autoRead: Volatile<boolean>;
    /** Fallback engine used when MiMo synthesis fails. */
    fallbackEngine: Volatile<FallbackEngine>;
    /** Edge-TTS voice used by the fallback engine. */
    edgeVoice: Volatile<string | undefined>;
    /** Which parts of a reply are read aloud. */
    readScope: Volatile<ReadScope>;
    /** Highlight the sentence being read inside the message. */
    highlight: Volatile<boolean>;
    /** Show the seekable progress bar in the floating player. */
    progressBar: Volatile<boolean>;
    muteWhileRecording: Volatile<boolean>;
}
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    apiKeyEnv: z<string, string, "volatile-defined">;
    baseUrl: z<string, string, "volatile-defined">;
    model: z<string, string, "volatile-defined">;
    voice: z<string, string, "volatile-defined">;
    voiceSamplePath: z<string, string, "volatile">;
    style: z<string, string, "volatile">;
    maxChars: z<number, number, "volatile-defined">;
    chunkChars: z<number, number, "volatile-defined">;
    timeoutMs: z<number, number, "volatile-defined">;
    autoRead: z<boolean, boolean, "volatile-defined">;
    fallbackEngine: z<"none" | "edge", "none" | "edge", "volatile-defined">;
    edgeVoice: z<string, string, "volatile-defined">;
    readScope: z<"text" | "all" | "smart" | "brief", "text" | "all" | "smart" | "brief", "volatile-defined">;
    highlight: z<boolean, boolean, "volatile-defined">;
    progressBar: z<boolean, boolean, "volatile-defined">;
    muteWhileRecording: z<boolean, boolean, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    apiKeyEnv: z<string, string, "volatile-defined">;
    baseUrl: z<string, string, "volatile-defined">;
    model: z<string, string, "volatile-defined">;
    voice: z<string, string, "volatile-defined">;
    voiceSamplePath: z<string, string, "volatile">;
    style: z<string, string, "volatile">;
    maxChars: z<number, number, "volatile-defined">;
    chunkChars: z<number, number, "volatile-defined">;
    timeoutMs: z<number, number, "volatile-defined">;
    autoRead: z<boolean, boolean, "volatile-defined">;
    fallbackEngine: z<"none" | "edge", "none" | "edge", "volatile-defined">;
    edgeVoice: z<string, string, "volatile-defined">;
    readScope: z<"text" | "all" | "smart" | "brief", "text" | "all" | "smart" | "brief", "volatile-defined">;
    highlight: z<boolean, boolean, "volatile-defined">;
    progressBar: z<boolean, boolean, "volatile-defined">;
    muteWhileRecording: z<boolean, boolean, "volatile-defined">;
}>>, "plain">;
/**
 * Read the whole config as one consistent snapshot at operation start. The
 * credential reference resolves through the host credentials service, so the
 * literal key never lives in a configuration file; an absent service, an
 * unknown reference, or a missing value all resolve to an empty key, which
 * the engine reports as `not-configured`.
 */
export declare function resolveEngineSnapshot(ctx: Context, config: Config, strict?: boolean): Promise<ReturnType<typeof resolveEngineConfig> & {
    hostIncompatible?: boolean;
}>;
/**
 * Structural view of the host `connection` service across DSH releases.
 * DSH 0.2.2 exposes `requestRejection(req)`; DSH 0.2.3 removed it in favour
 * of `admit(request)` (issue #5). The pinned 0.2.2 types declare only the
 * old contract, so both members are optional here and probed at runtime.
 */
interface ConnectionFence {
    admit?(request: {
        headers: IncomingMessage['headers'];
        method: string | undefined;
        url: string | undefined;
        socket: IncomingMessage['socket'];
    }): {
        peer?: unknown;
        rejection?: number;
    };
    requestRejection?(req: IncomingMessage): number | undefined;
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
export declare function connectionRejection(connection: ConnectionFence, authConnection: ConnectionFence | undefined, req: IncomingMessage): number | undefined;
/** True when neither fence contract exists (host interface removed/changed). */
export declare function isHostFenceMissing(connection: ConnectionFence, authConnection: ConnectionFence | undefined): boolean;
/**
 * Host registration: the settings presentation policy, the agent tool, and
 * the Web routes.
 * @param ctx - plugin context; the routes appear when `webServer` and
 * `connection` exist (Web and Desktop GUI compositions).
 * @param config - live volatile settings.
 */
export declare function apply(ctx: Context, config: Config): void;
export {};
