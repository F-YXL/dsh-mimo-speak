/**
 * Markdown → speakable-text normalization applied Host-side before synthesis.
 *
 * The MiMo TTS endpoint speaks whatever it is given; assistant replies are
 * Markdown, and reading decoration, fences, and URLs aloud is noise. The
 * normalization here is deliberately conservative: it removes presentation
 * markup while keeping the words, and it never invents text.
 * @module dsh-mimo-speak/normalize
 */
/**
 * Hard ceiling on raw Markdown fed to the regex chain below. Callers clamp
 * the *result* to `maxChars` (default 2000), so normalizing megabytes first
 * only buys quadratic regex behaviour on adversarial bracket/tag floods;
 * 20000 raw characters leave generous headroom for markup around a full
 * budget of speakable text.
 */
export declare const NORMALIZE_RAW_LIMIT = 20000;
/**
 * Convert assistant Markdown into text worth speaking aloud.
 *
 * Removes fenced code (kept as a short spoken note), inline-code markers,
 * heading/list/quote markers, emphasis markers, tables (cells joined with
 * commas), images, HTML tags, and link targets (the anchor text stays).
 * The raw input is truncated before any regex runs (see
 * {@link NORMALIZE_RAW_LIMIT}); a caller with a larger speakable budget
 * passes it so the ceiling scales as `max(20000, maxChars * 4)`.
 * @param markdown - raw assistant reply text.
 * @param maxChars - caller's speakable-character budget, when known.
 * @returns plain text suitable for TTS input.
 */
export declare function toSpeakableText(markdown: string, maxChars?: number): string;
/**
 * Cut a long text at a sentence boundary near `maxChars`.
 *
 * The synthesize route refuses oversized input; callers that prefer speaking a
 * prefix over refusing outright use this first.
 * @param text - normalized speakable text.
 * @param maxChars - inclusive character budget.
 * @returns the text unchanged when it fits, otherwise a prefix ending at the
 * last sentence boundary inside the budget (or a hard cut when there is none).
 */
export declare function clampText(text: string, maxChars: number): string;
