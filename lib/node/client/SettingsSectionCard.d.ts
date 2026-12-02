/**
 * MiMo read-aloud page in the DSH global Settings panel. Registered into the
 * `settings.section` list slot; it reuses the exact same form body as the
 * Plugins-page card, with its own controller and DOM id prefix so both surfaces
 * can stay mounted without sharing drafts or duplicate control ids.
 * @module dsh-mimo-speak/client/SettingsSectionCard
 */
import type { SettingsSectionCardProps } from './slots.ts';
/**
 * Render the MiMo settings page inside DSH Settings.
 * @param props - slot runtime props, injected form face and locale copy.
 * @returns the shared configuration form.
 */
export declare function SettingsSectionCard(props: SettingsSectionCardProps): import("react").JSX.Element;
