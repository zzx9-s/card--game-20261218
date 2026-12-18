// Emberfall Duel — the rules engine. Pure state transitions, no DOM, no timers:
// the browser UI (main.js), the opponent AI (ai.js) and the screenshot autopilot
// (shots.js) all drive the same functions, so what is tested is what is played.
//
// A duel: both duelists start at 24 life with a 24-card deck and 5 cards in hand.
// Each turn a duelist refills to 3 energy and draws back up to 5 cards, then plays
// any cards they can afford. Playing cards of the same suit back-to-back builds a
// Chain: each chained damage card deals +2 per link already in the chain.
// Armor absorbs damage before life. First to bring the other to 0 life wins.

import { buildDeckList, cardById } from './cards.js';
import { createRng, shuffled } from './rng.js';

export const MAX_LIFE = 24;
export const MAX_ARMOR = 15;
export const ENERGY_PER_TURN = 3;
export const HAND_SIZE = 5;
export const CHAIN_BONUS_PER_LINK = 2;

export const SIDE_PLAYER = 'player';
export const SIDE_OPPONENT = 'opponent';

/** The other side of the table. */
export function foeOf(side) {
  return side === SIDE_PLAYER ? SIDE_OPPONENT : SIDE_PLAYER;
}

function freshDuelist(name, title, rng) {
  return {
    name,
    title,
    life: MAX_LIFE,
    armor: 0,
    energy: ENERGY_PER_TURN,
    hand: [],
    deck: shuffled(buildDeckList(), rng),
    discard: [],
  };
}

/**
 * Create a new duel from a seed. Phase starts at 'player' with opening hands dealt;
 * the title screen is a UI concern layered over this state.
 */
export function createDuel(seed = 1) {
  const rng = createRng(seed);
  const state = {
    seed,
    rng,
    round: 1,
    phase: SIDE_PLAYER, // whose turn it is, or 'over'
    winner: null,
    player: freshDuelist('You', 'the Ashen Challenger', rng),
    opponent: freshDuelist('Warden of Cinders', 'keeper of the Ninth Bell', rng),
    chain: { side: null, suit: null, links: 0 },
    lastPlayed: { player: null, opponent: null },
    log: ['The Ninth Bell tolls. The duel begins.'],
    stats: { cardsPlayed: 0, damageDealt: 0, bestChain: 0, turnsTaken: 0 },
  };
  drawUpTo(state, SIDE_PLAYER, HAND_SIZE);
  drawUpTo(state, SIDE_OPPONENT, HAND_SIZE);
  return state;
}

/** Draw until the duelist holds `target` cards (reshuffling the discard if needed). */
export function drawUpTo(state, side, target) {
  const duelist = state[side];
  while (duelist.hand.length < target) {
    if (duelist.deck.length === 0) {
      if (duelist.discard.length === 0) return;
      duelist.deck = shuffled(duelist.discard, state.rng);
      duelist.discard = [];
    }
    duelist.hand.push(duelist.deck.pop());
  }
}

/** Draw `count` cards, respecting the hand cap of HAND_SIZE + 2 for draw effects. */
export function drawCards(state, side, count) {
  drawUpTo(state, side, Math.min(state[side].hand.length + count, HAND_SIZE + 2));
}

/** Can `side` afford the card at `handIndex` right now? */
export function canPlay(state, side, handIndex) {
  if (state.phase !== side) return false;
  const id = state[side].hand[handIndex];
  return id !== undefined && cardById(id).cost <= state[side].energy;
}

/** Indexes of every card `side` could play this moment. */
export function playableIndexes(state, side) {
  return state[side].hand.map((_, i) => i).filter((i) => canPlay(state, side, i));
}

/**
 * Apply `amount` damage to a duelist: armor absorbs first, the rest cuts life.
 * Returns { absorbed, lifeLost } so the UI can show both numbers.
 */
export function applyDamage(state, side, amount) {
  const target = state[side];
  const absorbed = Math.min(target.armor, amount);
  target.armor -= absorbed;
  const lifeLost = Math.min(target.life, amount - absorbed);
  target.life -= lifeLost;
  return { absorbed, lifeLost };
}

/**
 * Play the card at `handIndex` for `side`, resolving every effect and the chain
 * bonus. Returns an event list describing what happened (for animation and log),
 * or null if the play is illegal.
 */
export function playCard(state, side, handIndex) {
  if (!canPlay(state, side, handIndex)) return null;
  const me = state[side];
  const foe = state[foeOf(side)];
  const card = cardById(me.hand[handIndex]);
  me.hand.splice(handIndex, 1);
  me.discard.push(card.id);
  me.energy -= card.cost;
  state.lastPlayed[side] = card.id;
  if (side === SIDE_PLAYER) state.stats.cardsPlayed += 1;

  // Chain: consecutive same-suit cards in one turn empower damage cards.
  if (state.chain.side === side && state.chain.suit === card.suit) state.chain.links += 1;
  else state.chain = { side, suit: card.suit, links: 0 };
  if (side === SIDE_PLAYER) state.stats.bestChain = Math.max(state.stats.bestChain, state.chain.links);

  const events = [{ type: 'play', side, cardId: card.id, chainLinks: state.chain.links }];
  if (card.strip) {
    const stripped = Math.min(foe.armor, card.strip);
    foe.armor -= stripped;
    events.push({ type: 'strip', side: foeOf(side), amount: stripped });
  }
  if (card.damage) {
    const bonus = state.chain.links * CHAIN_BONUS_PER_LINK;
    const total = card.damage + bonus;
    const { absorbed, lifeLost } = applyDamage(state, foeOf(side), total);
    if (side === SIDE_PLAYER) state.stats.damageDealt += lifeLost + absorbed;
    events.push({ type: 'damage', side: foeOf(side), amount: total, bonus, absorbed, lifeLost });
  }
  if (card.armor) {
    me.armor = Math.min(MAX_ARMOR, me.armor + card.armor);
    events.push({ type: 'armor', side, amount: card.armor });
  }
  if (card.heal) {
    const healed = Math.min(MAX_LIFE - me.life, card.heal);
    me.life += healed;
    events.push({ type: 'heal', side, amount: healed });
  }
  if (card.energy) {
    me.energy += card.energy;
    events.push({ type: 'energy', side, amount: card.energy });
  }
  if (card.draw) {
    drawCards(state, side, card.draw);
    events.push({ type: 'draw', side, amount: card.draw });
  }
  pushLog(state, describePlay(state, side, card, events));
  checkForWinner(state);
  return events;
}

function describePlay(state, side, card, events) {
  const who = side === SIDE_PLAYER ? 'You play' : `${state.opponent.name} plays`;
  const hit = events.find((e) => e.type === 'damage');
  const chainNote = hit && hit.bonus ? ` (chain +${hit.bonus})` : '';
  return `${who} ${card.name}${hit ? ` — ${hit.amount} damage${chainNote}` : ''}.`;
}

/** Append a line to the duel log, keeping only the most recent few. */
export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 4) state.log.splice(0, state.log.length - 4);
}

/** End `side`'s turn: hand over, refill the next duelist, draw them up. */
export function endTurn(state, side) {
  if (state.phase !== side) return false;
  const next = foeOf(side);
  state.chain = { side: null, suit: null, links: 0 };
  state.phase = next;
  if (next === SIDE_PLAYER) {
    state.round += 1;
    state.stats.turnsTaken += 1;
  }
  const duelist = state[next];
  duelist.energy = ENERGY_PER_TURN;
  drawUpTo(state, next, HAND_SIZE);
  pushLog(state, next === SIDE_PLAYER ? `Round ${state.round} — your move.` : `${state.opponent.name} stirs…`);
  return true;
}

/** If either duelist is at 0 life, finish the duel and record the winner. */
export function checkForWinner(state) {
  if (state.phase === 'over') return state.winner;
  if (state.opponent.life <= 0) state.winner = SIDE_PLAYER;
  else if (state.player.life <= 0) state.winner = SIDE_OPPONENT;
  if (state.winner) {
    state.phase = 'over';
    pushLog(state, state.winner === SIDE_PLAYER ? 'The Warden falls. The bell is silent.' : 'You fall among the ashes.');
  }
  return state.winner;
}

/** True once the duel has a winner. */
export function isOver(state) {
  return state.phase === 'over';
}
