// Emberfall Duel — the card catalogue: four suits, twelve original cards.
// Every card is plain data; the engine (engine.js) interprets the effect fields:
//   damage  points dealt to the other duelist (armor absorbs first)
//   heal    life restored to the player of the card
//   armor   shield points gained (they absorb damage before life)
//   draw    extra cards drawn
//   energy  extra energy this turn
//   strip   enemy armor removed before damage lands

export const SUITS = {
  ember: { name: 'Ember', glyph: '◆', color: '#ff7a3c', deep: '#7a2408', motto: 'Burn first.' },
  tide: { name: 'Tide', glyph: '≈', color: '#39c2d7', deep: '#0a4a5c', motto: 'Flow, then flood.' },
  thorn: { name: 'Thorn', glyph: '✦', color: '#7ed957', deep: '#1e4d14', motto: 'Grow through pain.' },
  gloom: { name: 'Gloom', glyph: '☾', color: '#b388ff', deep: '#3a1a63', motto: 'Feed on the dark.' },
};

export const CARD_CATALOG = [
  // Ember — direct fire, the fastest clock in the game.
  { id: 'cinder-jab', suit: 'ember', name: 'Cinder Jab', cost: 1, damage: 4, text: 'Deal 4 damage.', flavor: 'A spark with intent.' },
  { id: 'pyre-lance', suit: 'ember', name: 'Pyre Lance', cost: 2, damage: 7, text: 'Deal 7 damage.', flavor: 'The bell tolls in flame.' },
  { id: 'ashen-nova', suit: 'ember', name: 'Ashen Nova', cost: 3, damage: 10, text: 'Deal 10 damage.', flavor: 'Everything the fire owed you.' },
  // Tide — tempo: cards, energy, recovery.
  { id: 'riptide', suit: 'tide', name: 'Riptide', cost: 1, damage: 3, draw: 1, text: 'Deal 3 damage. Draw 1 card.', flavor: 'It pulls twice.' },
  { id: 'mending-wave', suit: 'tide', name: 'Mending Wave', cost: 2, heal: 6, draw: 1, text: 'Restore 6 life. Draw 1 card.', flavor: 'Salt closes every wound.' },
  { id: 'deep-current', suit: 'tide', name: 'Deep Current', cost: 0, energy: 1, draw: 1, text: 'Gain 1 energy. Draw 1 card.', flavor: 'The river lends its strength.' },
  // Thorn — armor that bites back.
  { id: 'briar-guard', suit: 'thorn', name: 'Briar Guard', cost: 1, armor: 6, text: 'Gain 6 armor.', flavor: 'A wall that remembers.' },
  { id: 'thornlash', suit: 'thorn', name: 'Thornlash', cost: 2, damage: 5, armor: 4, text: 'Deal 5 damage. Gain 4 armor.', flavor: 'Strike, then root.' },
  { id: 'wildgrowth', suit: 'thorn', name: 'Wildgrowth', cost: 3, armor: 10, heal: 3, text: 'Gain 10 armor. Restore 3 life.', flavor: 'The grove provides.' },
  // Gloom — drain and strip, strongest when behind.
  { id: 'dread-hex', suit: 'gloom', name: 'Dread Hex', cost: 1, strip: 6, damage: 2, text: 'Remove 6 enemy armor. Deal 2 damage.', flavor: 'Courage rusts first.' },
  { id: 'night-siphon', suit: 'gloom', name: 'Night Siphon', cost: 2, damage: 5, heal: 3, text: 'Deal 5 damage. Restore 3 life.', flavor: 'Your heartbeat, borrowed.' },
  { id: 'umbral-feast', suit: 'gloom', name: 'Umbral Feast', cost: 3, damage: 8, heal: 4, text: 'Deal 8 damage. Restore 4 life.', flavor: 'The dark sets a table.' },
];

const BY_ID = new Map(CARD_CATALOG.map((card) => [card.id, card]));

/** Look up a card definition by id; throws on an unknown id so typos fail loudly. */
export function cardById(id) {
  const card = BY_ID.get(id);
  if (!card) throw new Error(`unknown card id: ${id}`);
  return card;
}

/** The headline number printed large on a card face: damage, else armor, else heal. */
export function headlineValue(card) {
  if (card.damage) return { label: 'DMG', value: card.damage };
  if (card.armor) return { label: 'ARMOR', value: card.armor };
  if (card.heal) return { label: 'HEAL', value: card.heal };
  return { label: 'FLOW', value: (card.energy ?? 0) + (card.draw ?? 0) };
}

/** A fresh 24-card deck list (two copies of every card), unshuffled. */
export function buildDeckList() {
  return CARD_CATALOG.flatMap((card) => [card.id, card.id]);
}
