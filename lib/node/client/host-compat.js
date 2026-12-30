/** Warn-once helper for optional host interfaces: degrade, never spam. */
const warned = new Set();
export function warnHostIncompatibleOnce(feature, detail) {
    if (warned.has(feature))
        return;
    warned.add(feature);
    console.warn(`[dsh-mimo-speak] host interface unavailable for ${feature}; that feature is disabled, the rest keeps working. Updating DSH or the plugin is optional.`, detail ?? '');
}
export function resetHostCompatWarningsForTest() { warned.clear(); }
export function missingHostServices(ctx, names) {
    return names.filter(name => {
        try {
            return ctx.get?.(name) === undefined;
        }
        catch {
            return true;
        }
    });
}
//# sourceMappingURL=host-compat.js.map