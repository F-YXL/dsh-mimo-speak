/**
 * Registration facts for the two configuration surfaces. Kept as data so the
 * slot wiring can be asserted without mounting React or a DSH client.
 * @module dsh-mimo-speak/client/settings-registration
 */
/** List-slot id of the MiMo page in DSH global Settings. */
export declare const SETTINGS_SECTION_ID = "mimo-speak-settings";
/** Nav order of the MiMo page; below the stock pages (which end near 60). */
export declare const SETTINGS_SECTION_ORDER = 80;
/** DOM id prefixes: the Plugins card keeps its historic ids; Settings differs. */
export declare const PLUGINS_FORM_ID_PREFIX = "mimo-speak";
export declare const SETTINGS_FORM_ID_PREFIX = "mimo-speak-settings";
/**
 * The two surfaces must never share one controller or one id prefix: SettingsForm
 * discards drafts on unmount, so a shared controller would let one surface wipe
 * the other's edits.
 */
export declare function surfacesAreIndependent(plugins: {
    controller: unknown;
    idPrefix: string;
}, settings: {
    controller: unknown;
    idPrefix: string;
}): boolean;
