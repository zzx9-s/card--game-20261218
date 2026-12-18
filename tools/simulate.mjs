import { createDuel } from '../game/src/engine.js';
import { stageShot } from '../game/src/shots.js';
let wins=0,losses=0,rounds=0;
for(let seed=1;seed<=200;seed++){const s=createDuel(seed);stageShot('victory',s);if(s.winner==='player')wins++;else losses++;rounds+=s.round;}
console.log('autopilot vs warden: wins',wins,'losses',losses,'avgRounds',(rounds/200).toFixed(1));
for(const name of ['battle','victory','defeat']){for(const seed of [7,42,20261218,1234,99]){const s=createDuel(seed);const scr=stageShot(name,s);console.log(name,seed,scr,'round',s.round,'you',s.player.life,'armor',s.player.armor,'hand',s.player.hand,'warden',s.opponent.life,'armor',s.opponent.armor,'winner',s.winner,'log',s.log.at(-1));}}
