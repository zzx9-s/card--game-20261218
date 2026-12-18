// Rendering: builds the card faces and paints engine state into the DOM.
// The board is plain HTML/CSS (crisp text at any size, readable card values),
// with a 1280×480 stage that scales to fit the window.

import { SUITS, cardById, headlineValue } from './cards.js';
import { MAX_ARMOR, MAX_LIFE, SIDE_OPPONENT, SIDE_PLAYER, canPlay } from './engine.js';

const $ = (id) => document.getElementById(id);

/** Escape text before injecting it as HTML (all strings here are ours, but be safe). */
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/**
 * One card face as HTML: cost gem, suit glyph, art panel, name, rules text and
 * the big headline value. `extraClass` marks playable / just-played / showcase.
 */
export function cardFaceHtml(cardId, extraClass = '', keyHint = '') {
  const card = cardById(cardId);
  const suit = SUITS[card.suit];
  const head = headlineValue(card);
  return `
  <div class="card suit-${card.suit} ${extraClass}" style="--suit:${suit.color};--suit-deep:${suit.deep}">
    <div class="card-top">
      <span class="cost-gem" title="Energy cost">${card.cost}</span>
      <span class="suit-name">${suit.name}</span>
      <span class="suit-glyph">${suit.glyph}</span>
    </div>
    <div class="card-art"><span class="art-glyph">${suit.glyph}</span></div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-text">${esc(card.text)}</div>
    <div class="card-foot">
      <span class="headline"><b>${head.value}</b><i>${head.label}</i></span>
      ${keyHint ? `<span class="key-hint">${keyHint}</span>` : `<span class="flavor">${esc(card.flavor)}</span>`}
    </div>
  </div>`;
}

/** A face-down card back (the opponent's hand). */
function cardBackHtml() {
  return '<div class="card-back"><span class="back-bell">♜</span></div>';
}

/** Life bar + numbers for one duelist panel. */
function paintDuelistPanel(prefix, duelist) {
  $(`${prefix}-name`).textContent = duelist.name;
  $(`${prefix}-title`).textContent = duelist.title;
  $(`${prefix}-life-num`).textContent = `${duelist.life} / ${MAX_LIFE}`;
  $(`${prefix}-life-bar`).style.width = `${(duelist.life / MAX_LIFE) * 100}%`;
  $(`${prefix}-life-bar`).classList.toggle('critical', duelist.life <= 7);
  $(`${prefix}-armor`).textContent = duelist.armor > 0 ? `⛨ ${duelist.armor}` : '⛨ 0';
  $(`${prefix}-armor`).classList.toggle('has-armor', duelist.armor > 0);
  $(`${prefix}-deck`).textContent = `Deck ${duelist.deck.length} · Discard ${duelist.discard.length}`;
  const pips = $(`${prefix}-energy`);
  pips.innerHTML = [0, 1, 2, 3, 4].map((i) =>
    `<span class="pip ${i < duelist.energy ? 'lit' : ''}"></span>`).join('')
    + `<span class="energy-num">${duelist.energy} energy</span>`;
}

/**
 * Paint the whole board from engine state. `ui` carries presentation flags:
 * { screen: 'title'|'duel'|'over', busy: opponent is animating }.
 */
export function renderBoard(state, ui) {
  paintDuelistPanel('opp', state.opponent);
  paintDuelistPanel('you', state.player);
  $('round-label').textContent = `ROUND ${state.round}`;
  $('turn-label').textContent = state.phase === 'over'
    ? 'DUEL OVER'
    : state.phase === SIDE_PLAYER ? 'YOUR TURN' : 'WARDEN’S TURN';
  $('turn-label').className = `turn-label ${state.phase === SIDE_PLAYER ? 'yours' : 'theirs'}`;

  // Opponent hand: backs only, count is public information.
  $('opp-hand').innerHTML = state.opponent.hand.map(cardBackHtml).join('');

  // Arena: the most recent card each side played, facing off.
  $('arena-opp').innerHTML = state.lastPlayed.opponent
    ? cardFaceHtml(state.lastPlayed.opponent, 'arena-card') : '<div class="arena-empty">—</div>';
  $('arena-you').innerHTML = state.lastPlayed.player
    ? cardFaceHtml(state.lastPlayed.player, 'arena-card') : '<div class="arena-empty">—</div>';

  // Chain meter: same-suit streak this turn.
  const chain = state.chain;
  $('chain-meter').innerHTML = chain.links > 0
    ? `<span class="chain-flame">🔥</span> CHAIN ×${chain.links + 1} · next ${SUITS[chain.suit].name} hit +${(chain.links + 1) * 2}`
    : '<span class="chain-idle">Chain same-suit cards for +2 damage per link</span>';

  $('duel-log').innerHTML = state.log.map((line) => `<div>${esc(line)}</div>`).join('');

  // Player hand: real buttons, disabled when unaffordable or not your turn.
  const hand = $('your-hand');
  hand.innerHTML = state.player.hand.map((cardId, index) => {
    const playable = ui.screen === 'duel' && !ui.busy && canPlay(state, SIDE_PLAYER, index);
    const afford = cardById(cardId).cost <= state.player.energy;
    return `<button type="button" class="hand-slot ${playable ? 'playable' : ''} ${afford ? '' : 'unaffordable'}"
      data-hand-index="${index}" ${playable ? '' : 'disabled'}
      aria-label="Play ${esc(cardById(cardId).name)} (key ${index + 1})">
      ${cardFaceHtml(cardId, '', String(index + 1))}</button>`;
  }).join('');

  const endBtn = $('end-turn');
  endBtn.disabled = !(ui.screen === 'duel' && !ui.busy && state.phase === SIDE_PLAYER);
  $('hint-line').textContent = ui.screen === 'duel'
    ? 'Click a card or press 1–7 · Space ends your turn · M mutes'
    : '';
}

/** Show/hide the title and end overlays; fill the end screen with duel stats. */
export function renderScreens(state, ui) {
  $('title-screen').classList.toggle('hidden', ui.screen !== 'title');
  const end = $('end-screen');
  end.classList.toggle('hidden', ui.screen !== 'over');
  if (ui.screen === 'over') {
    const won = state.winner === SIDE_PLAYER;
    $('end-title').textContent = won ? 'VICTORY' : 'DEFEAT';
    $('end-title').className = won ? 'end-title won' : 'end-title lost';
    $('end-subtitle').textContent = won
      ? 'The Warden of Cinders falls. The Ninth Bell is silent — the ashes are yours.'
      : 'You fall among the ashes. The bell tolls on, patient as ever.';
    const s = state.stats;
    $('end-stats').innerHTML = [
      ['Rounds', state.round],
      ['Cards played', s.cardsPlayed],
      ['Damage dealt', s.damageDealt],
      ['Best chain', s.bestChain > 0 ? `×${s.bestChain + 1}` : '—'],
      ['Life remaining', `${state.player.life} / ${MAX_LIFE}`],
      ['Warden’s life', `${state.opponent.life} / ${MAX_LIFE}`],
    ].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
  }
}

/** The four suit showcase cards fanned across the title screen. */
export function renderTitleShowcase() {
  $('title-cards').innerHTML = ['ashen-nova', 'mending-wave', 'wildgrowth', 'umbral-feast']
    .map((id, i) => cardFaceHtml(id, `showcase tilt-${i}`)).join('');
}

/**
 * Float a combat number over a duelist panel ('you' or 'opp'), e.g. −7, +6 ⛨.
 * Purely cosmetic; removed when its CSS animation ends.
 */
export function floatNumber(panel, text, kind) {
  const host = $(panel === SIDE_PLAYER ? 'you-panel' : 'opp-panel');
  const el = document.createElement('div');
  el.className = `floater ${kind}`;
  el.textContent = text;
  el.style.left = `${38 + Math.random() * 24}%`;
  host.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
  setTimeout(() => el.remove(), 1600);
}

/** Brief red/green pulse on a duelist panel when they take damage or heal. */
export function pulsePanel(panel, kind) {
  const host = $(panel === SIDE_PLAYER ? 'you-panel' : 'opp-panel');
  host.classList.remove('pulse-hurt', 'pulse-mend');
  void host.offsetWidth; // restart the animation
  host.classList.add(kind === 'hurt' ? 'pulse-hurt' : 'pulse-mend');
}
