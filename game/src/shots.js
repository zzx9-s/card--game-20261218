// Screenshot scenes behind ?shot=title|battle|victory|defeat&seed=N.
// Each scene plays the real rules forward with a fixed policy, so every frame is
// a genuine game state and the same seed always renders the same frame:
//   title   — a fresh duel behind the title screen
//   battle  — two full rounds of autopilot vs. the Warden, mid-third-turn
//   victory — the autopilot (full chain planning) plays the duel out and wins
//   defeat  — a passive player who only guards and mends, and loses

import { AUTOPILOT_OPTIONS, WARDEN_OPTIONS, chooseCardIndex, playWholeTurn } from './ai.js';
import { cardById } from './cards.js';
import { SIDE_OPPONENT, SIDE_PLAYER, endTurn, isOver, playCard } from './engine.js';

/** Play one full round: autopilot turn, then the Warden's turn. */
function playRound(state) {
  if (!isOver(state) && state.phase === SIDE_PLAYER) playWholeTurn(state, SIDE_PLAYER, AUTOPILOT_OPTIONS);
  if (!isOver(state) && state.phase === SIDE_OPPONENT) playWholeTurn(state, SIDE_OPPONENT, WARDEN_OPTIONS);
}

/** A timid policy for the defeat scene: never attack, only guard or mend. */
function playPassiveTurn(state) {
  let guard = 0;
  while (!isOver(state) && state.phase === SIDE_PLAYER && guard < 10) {
    guard += 1;
    const index = state.player.hand.findIndex((id) => {
      const card = cardById(id);
      return !card.damage && card.cost <= state.player.energy
        && ((card.armor && state.player.armor < 6) || (card.heal && state.player.life < 18));
    });
    if (index === -1) break;
    playCard(state, SIDE_PLAYER, index);
  }
  if (!isOver(state)) endTurn(state, SIDE_PLAYER);
}

/**
 * Advance `state` to the named scene and return which screen to show over it.
 * Unknown names fall back to the title scene.
 */
export function stageShot(name, state) {
  if (name === 'battle') {
    playRound(state);
    playRound(state);
    // Open the third turn with one played card so the arena and chain are live.
    if (!isOver(state) && state.phase === SIDE_PLAYER) {
      const index = chooseCardIndex(state, SIDE_PLAYER, AUTOPILOT_OPTIONS);
      if (index !== -1) playCard(state, SIDE_PLAYER, index);
    }
    return 'duel';
  }
  if (name === 'victory') {
    for (let round = 0; round < 60 && !isOver(state); round += 1) playRound(state);
    return 'over';
  }
  if (name === 'defeat') {
    for (let round = 0; round < 60 && !isOver(state); round += 1) {
      if (state.phase === SIDE_PLAYER) playPassiveTurn(state);
      if (!isOver(state) && state.phase === SIDE_OPPONENT) {
        playWholeTurn(state, SIDE_OPPONENT, { planChains: true, threshold: 0.5 });
      }
    }
    return 'over';
  }
  return 'title';
}
