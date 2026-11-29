/**
 * Visibility rule for the speak action's floating player panel.
 *
 * The panel exists only to host the optional progress bar. With the bar off the
 * speaker button is the whole control, so the panel — and every note it would
 * otherwise carry — stays out of the message row.
 * @module dsh-mimo-speak/client/panel-visibility
 */
/**
 * @param state - the panel's inputs.
 * @returns whether the panel may render beside the speaker button.
 */
export function playerPanelVisible(state) {
    return state.progressBar && state.panelOpen && (state.hasAudio || state.loading);
}
//# sourceMappingURL=panel-visibility.js.map