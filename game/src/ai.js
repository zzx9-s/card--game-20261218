// Opponent AI and the strong autopilot policy. Both score every affordable card
// against the live board and play the best one, repeatedly, until nothing scores
// above zero. The Warden plays the same policy with a small handicap: it never
// plans chains and sometimes passes a marginal card, so a careful player wins.

import { cardById } from './cards.js';
import {
  CHAIN_BONUS_PER_LINK, MAX_ARMOR, MAX_LIFE, foeOf, playableIndexes, playCard, endTurn, isOver,
} from './engine.js';

/**
 * Score one card for `side` on the current board. Lethal damage dominates;
 * otherwise damage is worth most, then armor when exposed, healing when hurt,
 * and draw/energy as tempo. `planChains` adds the value of extending a chain.
 */
export function scoreCard(state, side, cardId, { planChains = true } = {}) {
  const me = state[side];
  const foe = state[foeOf(side)];
  const card = cardById(cardId);
  let score = 0;
  if (card.strip) score += Math.min(foe.armor, card.strip) * 0.7;
  if (card.damage) {
    const chainBonus = planChains && state.chain.side === side && state.chain.suit === card.suit
      ? (state.chain.links + 1) * CHAIN_BONUS_PER_LINK
      : 0;
    const total = card.damage + chainBonus;
    const through = Math.max(0, total - Math.max(0, foe.armor - (card.strip ?? 0)));
    if (through >= foe.life) return 1000 + total; // lethal: always take it
    score += total * 1.6 + through * 0.8;
    if (planChains && state.chain.side !== side) score += 0.4; // starting a chain has option value
  }
  if (card.armor) {
    const room = MAX_ARMOR - me.armor;
    const exposure = me.life <= 10 ? 1.5 : me.armor === 0 ? 1.15 : 0.8;
    score += Math.min(card.armor, room) * exposure;
  }
  if (card.heal) {
    const missing = MAX_LIFE - me.life;
    score += Math.min(card.heal, missing) * (me.life <= 10 ? 1.6 : 1.0);
    if (missing === 0) score -= 2; // never waste a heal at full life
  }
  if (card.draw) score += card.draw * 1.8;
  if (card.energy) score += card.energy * 1.6;
  score -= card.cost * 0.55; // prefer efficient lines, keep options open
  return score;
}

/** Index of the best card to play now, or -1 to pass. Ties break to the cheaper card. */
export function chooseCardIndex(state, side, options = {}) {
  let bestIndex = -1;
  let bestScore = options.threshold ?? 0.5;
  for (const index of playableIndexes(state, side)) {
    const score = scoreCard(state, side, state[side].hand[index], options);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }
  return bestIndex;
}

/**
 * Play a whole turn for `side` synchronously (used by tests and screenshot
 * scenes). Returns the list of played card ids in order.
 */
export function playWholeTurn(state, side, options = {}) {
  const played = [];
  while (!isOver(state) && state.phase === side) {
    const index = chooseCardIndex(state, side, options);
    if (index === -1) break;
    played.push(state[side].hand[index]);
    playCard(state, side, index);
  }
  if (!isOver(state)) endTurn(state, side);
  return played;
}

/** The Warden's turn options: no chain planning, passes marginal cards. */
export const WARDEN_OPTIONS = { planChains: false, threshold: 2.2 };

/** The autopilot's turn options: full chain planning, plays anything useful. */
export const AUTOPILOT_OPTIONS = { planChains: true, threshold: 0.5 };
