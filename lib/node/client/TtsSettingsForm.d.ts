/**
 * Shared MiMo settings form body used by both surfaces: the Plugins-page
 * configuration card and the DSH global Settings section. The write-only API
 * key (host credentials store), endpoint, model, voice, style, budgets and the
 * sample player are identical; only the DOM id prefix changes so both surfaces
 * can stay mounted without duplicate control ids.
 *
 * The form frame follows the platform's configuration-form conventions for
 * saving, discarding, overrides and read-only/unavailable handling.
 * @module dsh-mimo-speak/client/TtsSettingsForm
 */
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots';
import type { MimottsLocaleKey } from './locales.ts';
import type { TtsSettingsInjected } from './slots.ts';
/** Props shared by both settings surfaces; ids are prefixed to avoid collisions. */
export type TtsSettingsFormProps = InjectFace<TtsSettingsInjected> & {
    /** Translate function supplied by the slot renderer's locale seat. */
    t: (key: MimottsLocaleKey) => string;
    /** Prefix for every DOM id so two mounted forms stay independent. */
    idPrefix: string;
};
/**
 * Render the MiMo settings form.
 * @param props - injected form face, locale copy and the id prefix.
 * @returns the configuration form with its sample player.
 */
export declare function TtsSettingsForm({ t, idPrefix, useForm, edit, resetField, save, discard, synthesize, test }: TtsSettingsFormProps): import("react").JSX.Element;
