/**
 * MiMo TTS speech synthesis, browser half.
 *
 * Two contributions, both registered through the typed slot system:
 * - `plugins.bundle.config` (keyed by the npm package name): the plugin's
 *   configuration card on the Plugins page, mounted on the bundle's detail
 *   page — the official seat for a bundle's own configuration;
 * - `conversation.chat.assistant-actions`: the volume button under every
 *   finalized assistant message, with its floating player (draggable progress
 *   bar) once audio exists.
 *
 * Neither entry owns business state: configuration flows through
 * `ctx.configForms` (`mimo-speak` namespace), synthesis through the Host's
 * `/api/mimo-speak` routes, text from the Conversation binding through `useChat`,
 * and copy through `ctx.locale`.
 * @module dsh-mimo-speak/client
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
export type { BundleConfigCardProps, SettingsSectionCardProps, SpeakActionInjected, SpeakActionProps, } from './slots.ts';
/**
 * No hard inject: each feature waits for only the services it needs, so a
 * future host removing one interface degrades that feature instead of
 * disabling the whole plugin. Updates stay optional.
 */
export declare const inject: string[];
/**
 * Mount the speak entry and the Plugins-page configuration card.
 * @param ctx - the browser plugin context.
 */
export declare function apply(ctx: ClientContext): void;
