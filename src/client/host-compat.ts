/** Warn-once helper for optional host interfaces: degrade, never spam. */
const warned = new Set<string>()
export function warnHostIncompatibleOnce(feature: string, detail?: unknown): void {
  if (warned.has(feature)) return
  warned.add(feature)
  console.warn(`[dsh-mimo-speak] host interface unavailable for ${feature}; that feature is disabled, the rest keeps working. Updating DSH or the plugin is optional.`, detail ?? '')
}
export function resetHostCompatWarningsForTest(): void { warned.clear() }
export function missingHostServices(ctx: { get?(name: string): unknown }, names: string[]): string[] {
  return names.filter(name => {
    try { return ctx.get?.(name) === undefined } catch { return true }
  })
}
