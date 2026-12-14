/**
 * Markdown → speakable-text normalization applied Host-side before synthesis.
 *
 * The MiMo TTS endpoint speaks whatever it is given; assistant replies are
 * Markdown, and reading decoration, fences, and URLs aloud is noise. The
 * normalization here is deliberately conservative: it removes presentation
 * markup while keeping the words, and it never invents text.
 * @module dsh-mimo-speak/normalize
 */
/** Replacement spoken for a fenced code block (reading code aloud is noise). */
const CODE_FENCE_NOTE = '代码略。';
/**
 * Hard ceiling on raw Markdown fed to the regex chain below. Callers clamp
 * the *result* to `maxChars` (default 2000), so normalizing megabytes first
 * only buys quadratic regex behaviour on adversarial bracket/tag floods;
 * 20000 raw characters leave generous headroom for markup around a full
 * budget of speakable text.
 */
export const NORMALIZE_RAW_LIMIT = 20000;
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
export function toSpeakableText(markdown, maxChars) {
    const rawLimit = maxChars !== undefined && Number.isFinite(maxChars) && maxChars > 0
        ? Math.max(NORMALIZE_RAW_LIMIT, Math.floor(maxChars) * 4)
        : NORMALIZE_RAW_LIMIT;
    let text = markdown.length > rawLimit ? markdown.slice(0, rawLimit) : markdown;
    // Fenced code: one spoken note per block, whatever its language.
    text = text.replace(/```[\s\S]*?```/g, `\n${CODE_FENCE_NOTE}\n`);
    text = text.replace(/~~~[\s\S]*?~~~/g, `\n${CODE_FENCE_NOTE}\n`);
    // Inline code keeps its content, loses its ticks.
    text = text.replace(/`([^`\n]*)`/g, '$1');
    // Images: drop entirely (alt text is rarely speakable). Anchor text may
    // not contain `[`: nested brackets are not speakable link text, and
    // excluding them keeps a flood of `[` linear instead of quadratic.
    // Targets and tags are length-bounded for the same reason.
    text = text.replace(/!\[[^\[\]]{0,1000}\]\([^)\n]{0,2048}\)/g, '');
    // Links keep the anchor text; the URL is never spoken.
    text = text.replace(/\[([^\[\]]{0,1000})\]\([^)\n]{0,2048}\)/g, '$1');
    text = text.replace(/\[([^\[\]]{0,1000})\]\[[^\[\]]{0,1000}\]/g, '$1');
    // Reference definitions and HTML tags.
    text = text.replace(/^\[[^\[\]]{0,1000}\]:\s+\S+.*$/gmu, '');
    text = text.replace(/<\/?[a-zA-Z][^>\n]{0,256}>/g, '');
    // Headings, bullets, quotes, and horizontal rules.
    text = text.replace(/^#{1,6}\s+/gmu, '');
    text = text.replace(/^\s*(?:[-*+]|\d+[.)])\s+/gmu, '');
    text = text.replace(/^\s*>\s?/gmu, '');
    text = text.replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gmu, '\n');
    // Tables: keep cell text in reading order, drop alignment and cell markup.
    text = text.replace(/^\|?[\s:|-]+\|[\s:|-]*$/gmu, '');
    text = text.replace(/\s*\|\s*/g, '，');
    // Emphasis and strikethrough markers only; the words stay.
    text = text.replace(/(\*\*|__|~~)/g, '');
    text = text.replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g, '$1');
    text = text.replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, '$1');
    // Escaped punctuation keeps the punctuation.
    text = text.replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1');
    // Whitespace: collapse runs, trim each line, drop empty lines.
    text = text.replace(/[ \t]+/g, ' ');
    text = text.split('\n').map(line => line.trim()).filter(line => line !== '').join('\n');
    return text.trim();
}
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
export function clampText(text, maxChars) {
    if (text.length <= maxChars)
        return text;
    const prefix = text.slice(0, maxChars);
    const boundary = Math.max(prefix.lastIndexOf('。'), prefix.lastIndexOf('！'), prefix.lastIndexOf('？'), prefix.lastIndexOf('!'), prefix.lastIndexOf('?'), prefix.lastIndexOf('.'));
    return boundary > maxChars / 2 ? prefix.slice(0, boundary + 1) : prefix;
}
//# sourceMappingURL=normalize.js.map