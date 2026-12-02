import { jsx as _jsx } from "react/jsx-runtime";
/**
 * MiMo read-aloud page in the DSH global Settings panel. Registered into the
 * `settings.section` list slot; it reuses the exact same form body as the
 * Plugins-page card, with its own controller and DOM id prefix so both surfaces
 * can stay mounted without sharing drafts or duplicate control ids.
 * @module dsh-mimo-speak/client/SettingsSectionCard
 */
import { SETTINGS_FORM_ID_PREFIX } from "./settings-registration.js";
import { TtsSettingsForm } from "./TtsSettingsForm.js";
/**
 * Render the MiMo settings page inside DSH Settings.
 * @param props - slot runtime props, injected form face and locale copy.
 * @returns the shared configuration form.
 */
export function SettingsSectionCard(props) {
    return _jsx(TtsSettingsForm, { ...props, idPrefix: SETTINGS_FORM_ID_PREFIX });
}
//# sourceMappingURL=SettingsSectionCard.js.map