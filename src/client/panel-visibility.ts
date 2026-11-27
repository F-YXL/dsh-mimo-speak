/**
 * Visibility rule for the speak action's floating player panel.
 *
 * The panel exists only to host the optional progress bar. With the bar off the
 * speaker button is the whole control, so the panel — and every note it would
 * otherwise carry — stays out of the message row.
 * @module dsh-mimo-speak/client/panel-visibility
 */

/** Inputs that decide whether the floating player panel may render. */
export interface PlayerPanelState {
  /** Whether the user enabled the seekable progress bar. */
  progressBar: boolean
  /** Whether the reader has opened the panel for this entry. */
  panelOpen: boolean
  /** Whether a player holds audio ready to play. */
  hasAudio: boolean
  /** Whether synthesis is still in flight (the panel would show a shimmer). */
  loading: boolean
}

/**
 * @param state - the panel's inputs.
 * @returns whether the panel may render beside the speaker button.
 */
export function playerPanelVisible(state: PlayerPanelState): boolean {
  return state.progressBar && state.panelOpen && (state.hasAudio || state.loading)
}
