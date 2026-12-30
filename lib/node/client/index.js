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
import { MIMOSPEAK_NAMESPACE, MIMOSPEAK_PACKAGE_KEY } from "../settings.js";
import { BundleConfigCard } from "./BundleConfigCard.js";
import { SettingsSectionCard } from "./SettingsSectionCard.js";
import { requestSpeech } from "./api.js";
import { NS, en, zh } from "./locales.js";
import { SETTINGS_SECTION_ID, SETTINGS_SECTION_ORDER } from "./settings-registration.js";
import { SpeakAction } from "./SpeakAction.js";
import { TtsSettingsController } from "./settings-controller.js";
import { ensureTtsStatus, ttsStatusStore } from "./status.js";
import { injectStyles } from "./styles.js";
import { warnHostIncompatibleOnce } from "./host-compat.js";
/**
 * No hard inject: each feature waits for only the services it needs, so a
 * future host removing one interface degrades that feature instead of
 * disabling the whole plugin. Updates stay optional.
 */
export const inject = [];
/**
 * Mount the speak entry and the Plugins-page configuration card.
 * @param ctx - the browser plugin context.
 */
export function apply(ctx) {
    ctx.effect(() => injectStyles(), 'dsh-mimo-speak: styles');
    void ensureTtsStatus();
    // Speak action: needs only slots + locale.
    ctx.inject(['slots', 'locale'], (child) => {
        try {
            child.effect(() => child.locale.register(NS, { zh, en }), 'dsh-mimo-speak: dictionaries');
            child.slots.inject('conversation.chat.assistant-actions', () => child.slots.register({
                name: 'conversation.chat.assistant-actions',
                id: 'mimo-speak',
                order: 20,
                locale: NS,
                inject: () => ({
                    hooks: { status: ttsStatusStore() },
                    ensureStatus: () => { void ensureTtsStatus(); },
                    synthesize: requestSpeech,
                }),
            }, SpeakAction));
        }
        catch (error) {
            warnHostIncompatibleOnce('speak-action', error);
        }
    });
    // Configuration cards: additionally need configForms + remote.credentials.
    // If a future host removes those, only the cards degrade.
    ctx.inject(['slots', 'locale', 'configForms', 'remote', 'remote.credentials'], (child) => {
        try {
            const t = child.locale.bind(NS);
            const makeController = () => new TtsSettingsController(child.configForms.get(MIMOSPEAK_NAMESPACE), async (ref, value) => (await child.remote.credentials.set(ref, value)).ok);
            const controller = makeController();
            child.effect(() => () => { controller.dispose(); }, 'dsh-mimo-speak: settings form');
            child.effect(() => child.configForms.whileServed([MIMOSPEAK_NAMESPACE], () => {
                const offCard = child.slots.inject('plugins.bundle.config', () => child.slots.register({
                    name: 'plugins.bundle.config',
                    key: MIMOSPEAK_PACKAGE_KEY,
                    locale: NS,
                    inject: () => controller.inject(),
                }, BundleConfigCard));
                return () => { offCard(); };
            }), 'dsh-mimo-speak: plugins-page card');
            const settingsController = makeController();
            child.effect(() => () => { settingsController.dispose(); }, 'dsh-mimo-speak: settings-section form');
            child.effect(() => child.configForms.whileServed([MIMOSPEAK_NAMESPACE], () => {
                const offSection = child.slots.inject('settings.section', () => child.slots.register({
                    name: 'settings.section',
                    id: SETTINGS_SECTION_ID,
                    order: SETTINGS_SECTION_ORDER,
                    label: () => t('settingsTitle'),
                    locale: NS,
                    inject: () => settingsController.inject(),
                }, SettingsSectionCard));
                return () => { offSection(); };
            }), 'dsh-mimo-speak: settings section');
        }
        catch (error) {
            warnHostIncompatibleOnce('config-cards', error);
        }
    });
}
//# sourceMappingURL=index.js.map