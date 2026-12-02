/**
 * The plugin's configuration card on the Plugins page: registered into the
 * `plugins.bundle.config` keyed slot (key = the npm package name), it renders
 * inside the bundle's detail page between its description and its rows. The
 * form body lives in {@link TtsSettingsForm} so the DSH global Settings section
 * can render the same controls with its own form controller and DOM ids.
 * @module dsh-mimo-speak/client/BundleConfigCard
 */
import type { BundleConfigCardProps } from './slots.ts';
/**
 * Render the Plugins-page configuration card.
 * @param props - slot runtime props, injected form face and locale copy.
 * @returns the form on the page view, or null for a summary dispatch.
 */
export declare function BundleConfigCard({ view, ...form }: BundleConfigCardProps): import("react").JSX.Element | null;
