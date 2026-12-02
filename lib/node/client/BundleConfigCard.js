import { jsx as _jsx } from "react/jsx-runtime";
/**
 * The plugin's configuration card on the Plugins page: registered into the
 * `plugins.bundle.config` keyed slot (key = the npm package name), it renders
 * inside the bundle's detail page between its description and its rows. The
 * form body lives in {@link TtsSettingsForm} so the DSH global Settings section
 * can render the same controls with its own form controller and DOM ids.
 * @module dsh-mimo-speak/client/BundleConfigCard
 */
import { PLUGINS_FORM_ID_PREFIX } from "./settings-registration.js";
import { TtsSettingsForm } from "./TtsSettingsForm.js";
/**
 * Render the Plugins-page configuration card.
 * @param props - slot runtime props, injected form face and locale copy.
 * @returns the form on the page view, or null for a summary dispatch.
 */
export function BundleConfigCard({ view, ...form }) {
    if (view !== 'page')
        return null;
    return _jsx(TtsSettingsForm, { ...form, idPrefix: PLUGINS_FORM_ID_PREFIX });
}
//# sourceMappingURL=BundleConfigCard.js.map