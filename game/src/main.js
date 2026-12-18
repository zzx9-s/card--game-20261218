// Emberfall Duel — entry point. Wires the engine to the DOM: mouse clicks,
// keyboard play (1–7 play a card, Space ends the turn, Enter starts, R restarts,
// M mutes), the Warden's animated turn, and the ?shot= screenshot scenes.

import { WARDEN_OPTIONS, chooseCardIndex } from './ai.js';
import { isMuted, soundBell, soundDamage, soundMend, soundPlayCard, toggleMute, unlockAudio } from './audio.js';
import { SIDE_OPPONENT, SIDE_PLAYER, createDuel, endTurn, isOver, playCard } from './engine.js';
import { floatNumber, pulsePanel, renderBoard, renderScreens, renderTitleShowcase } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const baseSeed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 20261218;

let duel = createDuel(baseSeed);
let rematchCount = 0;
const ui = { screen: 'title', busy: false };

function paint() {
  renderBoard(duel, ui);
  renderScreens(duel, ui);
}

/** Turn engine events into floating numbers, panel pulses and sounds. */
function presentEvents(events) {
  for (const event of events) {
    if (event.type === 'damage' && event.amount > 0) {
      floatNumber(event.side, `−${event.amount}${event.bonus ? ` (chain +${event.bonus})` : ''}`, 'hurt');
      pulsePanel(event.side, 'hurt');
      soundDamage(event.amount);
    } else if (event.type === 'armor') {
      floatNumber(event.side, `+${event.amount} ⛨`, 'mend');
      soundMend();
    } else if (event.type === 'heal' && event.amount > 0) {
      floatNumber(event.side, `+${event.amount} ♥`, 'mend');
      pulsePanel(event.side, 'mend');
      soundMend();
    } else if (event.type === 'strip' && event.amount > 0) {
      floatNumber(event.side, `−${event.amount} ⛨`, 'hurt');
    }
  }
}

/** If the duel just ended, move to the end screen and toll the bell. */
function settleIfOver() {
  if (!isOver(duel)) return false;
  ui.screen = 'over';
  ui.busy = false;
  soundBell(duel.winner === SIDE_PLAYER);
  paint();
  return true;
}

/** The player plays the card at `handIndex` (click or number key). */
function playerPlays(handIndex) {
  if (ui.screen !== 'duel' || ui.busy) return;
  unlockAudio();
  const events = playCard(duel, SIDE_PLAYER, handIndex);
  if (!events) return;
  soundPlayCard();
  presentEvents(events);
  paint();
  settleIfOver();
}

/** The player ends their turn; the Warden answers card by card, animated. */
function playerEndsTurn() {
  if (ui.screen !== 'duel' || ui.busy || duel.phase !== SIDE_PLAYER) return;
  unlockAudio();
  endTurn(duel, SIDE_PLAYER);
  ui.busy = true;
  paint();
  const stepWarden = () => {
    if (settleIfOver()) return;
    const index = duel.phase === SIDE_OPPONENT ? chooseCardIndex(duel, SIDE_OPPONENT, WARDEN_OPTIONS) : -1;
    if (index === -1) {
      if (duel.phase === SIDE_OPPONENT) endTurn(duel, SIDE_OPPONENT);
      ui.busy = false;
      paint();
      settleIfOver();
      return;
    }
    const events = playCard(duel, SIDE_OPPONENT, index);
    soundPlayCard();
    if (events) presentEvents(events);
    paint();
    setTimeout(stepWarden, 720);
  };
  setTimeout(stepWarden, 650);
}

/** Start (or restart) a duel. Rematches use a fresh seed so no two duels match. */
function startDuel() {
  unlockAudio();
  rematchCount += 1;
  duel = createDuel(baseSeed + rematchCount * 7919);
  ui.screen = 'duel';
  ui.busy = false;
  paint();
}

function wireInput() {
  document.getElementById('your-hand').addEventListener('click', (event) => {
    const slot = event.target.closest('[data-hand-index]');
    if (slot) playerPlays(Number(slot.dataset.handIndex));
  });
  document.getElementById('end-turn').addEventListener('click', playerEndsTurn);
  document.getElementById('play-button').addEventListener('click', startDuel);
  document.getElementById('again-button').addEventListener('click', startDuel);
  document.getElementById('mute-button').addEventListener('click', () => {
    unlockAudio();
    document.getElementById('mute-button').textContent = toggleMute() ? '🔇' : '🔊';
  });
  window.addEventListener('keydown', (event) => {
    if (event.key >= '1' && event.key <= '7') playerPlays(Number(event.key) - 1);
    else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (ui.screen === 'duel') playerEndsTurn();
      else startDuel();
    } else if (event.key === 'r' || event.key === 'R') {
      if (ui.screen === 'over') startDuel();
    } else if (event.key === 'm' || event.key === 'M') {
      document.getElementById('mute-button').textContent = toggleMute() ? '🔇' : '🔊';
    }
  });
}

/** Scale the fixed 1280×480 stage to fit the window, keeping its aspect. */
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 480);
  document.getElementById('stage').style.transform = `translate(-50%, -50%) scale(${scale})`;
}

renderTitleShowcase();
if (shotName) {
  document.body.classList.add('shot-mode');
  ui.screen = stageShot(shotName, duel);
}
wireInput();
fitStage();
window.addEventListener('resize', fitStage);
paint();
