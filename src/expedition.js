import { closedCount } from './lab.js';

export const incidentReward = 35;

export const sectors = [
  {
    id: 'harbor', name: 'Harbor Reach', cases: ['ghost-zero', 'red-line'],
    briefing: 'Restore the inlet and breakwater gauges before testing the harbor’s response to a surge.',
    trial: 'Surge at the breakwater', reward: 30,
    report: 'The tide gate opened with the first valid threshold reading. The old failover remained on a separate relay, where delayed packets could still unsettle it.',
    threats: [
      { name: 'Breakwater surge', hull: 52, impact: 14, signal: 2, plating: 3, filtering: 1 },
      { name: 'Wake feedback', hull: 33, impact: 5, signal: 8, plating: 2, filtering: 3 },
    ],
  },
  {
    id: 'relay', name: 'Relay Passage', cases: ['replay-burst', 'midnight-clock'],
    briefing: 'Reconcile delayed radio packets and clock readings before taking the relay through an interference drill.',
    trial: 'Carrier interference', reward: 45,
    report: 'The relay could withstand interference once it recognized replayed packets and normalized time. Its log led the crew to the storm gateway.',
    threats: [
      { name: 'Carrier echo', hull: 72, impact: 5, signal: 15, plating: 7, filtering: 2 },
      { name: 'Sequencer overload', hull: 52, impact: 10, signal: 7, plating: 5, filtering: 5 },
    ],
  },
  {
    id: 'offshore', name: 'Outer Waters', cases: ['quiet-channel', 'storm-queue'],
    briefing: 'Patch the current monitor and storm gateway before putting the entire network through a storm.',
    trial: 'The offshore storm', reward: 60,
    report: 'Every station reported cleanly through the storm. When the gateway recovered its last packet, the crew confirmed that the full monitoring network was back in service.',
    threats: [
      { name: 'Storm front', hull: 88, impact: 16, signal: 9, plating: 8, filtering: 5 },
      { name: 'Gateway burst', hull: 64, impact: 5, signal: 15, plating: 4, filtering: 8 },
      { name: 'Current spike', hull: 38, impact: 8, signal: 6, plating: 3, filtering: 2 },
    ],
  },
];

export const equipment = [
  { id: 'buffer', name: 'Hull buffer', slot: 'Hull', price: 36, boosts: { hull: 26, plating: 3 }, description: 'Reinforces the chassis against physical surges.' },
  { id: 'coil', name: 'Impulse coil', slot: 'Module', price: 30, boosts: { impact: 8 }, description: 'Improves impact output against weak plating.' },
  { id: 'tuner', name: 'Carrier tuner', slot: 'Module', price: 35, boosts: { signal: 9 }, description: 'Increases output against weak signal shielding.' },
  { id: 'damper', name: 'Wave damper', slot: 'Control', price: 42, boosts: { plating: 4, filtering: 4 }, description: 'Reduces both impacts and signal interference.' },
  { id: 'lining', name: 'Isolation lining', slot: 'Hull', sector: 'relay', price: 58, boosts: { hull: 24, filtering: 8 }, description: 'Insulates the chassis during interference drills.' },
  { id: 'beacon-capacitor', name: 'Beacon capacitor', slot: 'Control', sector: 'offshore', price: 64, boosts: { signal: 8, hull: 20 }, description: 'Stores reserve power for extended storm exposure.' },
];

export const strategies = {
  impulse: { name: 'Impact sweep', description: 'Boost impact output against lightly plated threats.', impact: 1.34, signal: 0.75, incoming: 1 },
  carrier: { name: 'Signal sweep', description: 'Boost signal output against weak filtering.', impact: 0.75, signal: 1.45, incoming: 1 },
  guarded: { name: 'Guarded transit', description: 'Reduce both outgoing and incoming damage.', impact: 0.80, signal: 0.87, incoming: 0.64 },
};

export const findSector = (id) => sectors.find((sector) => sector.id === id);
export const sectorForCase = (id) => sectors.find((sector) => sector.cases.includes(id));
// Tolerate saved progress from before gear/trials existed, or with a
// malformed shape, instead of crashing the shop and loadout pages.
export function gearOf(lab) {
  const gear = lab?.gear;
  return {
    owned: Array.isArray(gear?.owned) ? gear.owned : [],
    equipped: gear?.equipped && typeof gear.equipped === 'object' && !Array.isArray(gear.equipped)
      ? gear.equipped : {},
  };
}
export const isCleared = (lab, id) => Boolean(lab?.trials?.[id]);

export function sectorOpen(lab, id) {
  const index = sectors.findIndex((sector) => sector.id === id);
  return index === 0 || (index > 0 && isCleared(lab, sectors[index - 1].id));
}

export function caseAvailable(lab, id) {
  return Boolean(lab?.records?.[id]) || sectorOpen(lab, sectorForCase(id)?.id);
}

export function trialReady(lab, sector) {
  return sectorOpen(lab, sector.id) && sector.cases.every((id) => lab?.records?.[id]?.closed);
}

export function expeditionScore(lab) {
  return closedCount(lab) + sectors.filter(({ id }) => isCleared(lab, id)).length;
}

export function credits(lab) {
  const earned = closedCount(lab) * incidentReward +
    sectors.filter(({ id }) => isCleared(lab, id)).reduce((sum, sector) => sum + sector.reward, 0);
  const spent = equipment.filter(({ id }) => gearOf(lab).owned.includes(id)).reduce((sum, item) => sum + item.price, 0);
  return earned - spent;
}

export function availableEquipment(lab, item) {
  return !item.sector || sectorOpen(lab, item.sector);
}

export function crewStats(lab) {
  const cases = closedCount(lab);
  const stats = { hull: 76 + cases * 5, impact: 13 + cases, signal: 9 + cases, plating: 2, filtering: 2 };
  for (const id of Object.values(gearOf(lab).equipped)) {
    const item = equipment.find((entry) => entry.id === id);
    if (!item) continue;
    for (const [stat, bonus] of Object.entries(item.boosts)) stats[stat] += bonus;
  }
  return stats;
}

function damage(impact, signal, target) {
  return Math.max(1, Math.max(0, Math.round(impact) - target.plating) +
    Math.max(0, Math.round(signal) - target.filtering));
}

export function simulateTrial(lab, sector, strategy) {
  const stats = crewStats(lab);
  const plan = strategies[strategy];
  if (!plan) throw new Error('Choose a trial strategy.');
  let hull = stats.hull;
  const threats = sector.threats.map((entry) => ({ ...entry, remaining: entry.hull }));
  const rounds = [];
  for (let round = 1; round <= 40 && hull > 0; round++) {
    const target = threats.find((entry) => entry.remaining > 0);
    if (!target) break;
    const dealt = damage(stats.impact * plan.impact, stats.signal * plan.signal, target);
    target.remaining = Math.max(0, target.remaining - dealt);
    const incoming = threats.reduce((total, entry) => entry.remaining <= 0 ? total :
      total + damage(entry.impact, entry.signal, stats), 0);
    const taken = Math.round(incoming * plan.incoming);
    hull = Math.max(0, hull - taken);
    rounds.push({ round, target: target.name, remaining: target.remaining, dealt, taken, down: target.remaining === 0, hull });
  }
  return { victory: threats.every((entry) => entry.remaining === 0), hull, maxHull: stats.hull, threats, rounds };
}

function update(lab, fields, message, result) {
  return { lab: { ...lab, ...fields, revision: (Number.isInteger(lab?.revision) ? lab.revision : 0) + 1 }, message, result };
}

export function expeditionAction(lab, action, id, strategy) {
  if (action === 'trial') {
    const sector = findSector(id);
    if (!sector || !trialReady(lab, sector)) return { message: 'Close the sector’s two incidents to unlock this trial.' };
    if (typeof strategy !== 'string' || !Object.hasOwn(strategies, strategy)) return { message: 'Choose a trial strategy.' };
    const result = simulateTrial(lab, sector, strategy);
    if (!result.victory) return { result, message: 'Trial failed. Adjust the loadout or choose another strategy.' };
    if (isCleared(lab, id)) return { result, message: 'Trial cleared again.' };
    return update(lab, { trials: { ...lab.trials, [id]: true } }, `Trial cleared. +${sector.reward} supply credits. Report added to your shift log.`, result);
  }

  const item = equipment.find((entry) => entry.id === id);
  if (!item) return { message: 'Choose an item from the supply shop.' };
  const gear = gearOf(lab);
  const owned = gear.owned.includes(id);
  if (action === 'buy' && availableEquipment(lab, item) && !owned && credits(lab) >= item.price) {
    return update(lab, { gear: { ...gear, owned: [...gear.owned, id] } }, `${item.name} added to your loadout inventory.`);
  }
  if (action === 'equip' && owned) {
    const equipped = { ...gear.equipped };
    const remove = equipped[item.slot] === id;
    if (remove) delete equipped[item.slot];
    else equipped[item.slot] = id;
    return update(lab, { gear: { ...gear, equipped } }, `${item.name} ${remove ? 'unequipped' : 'equipped'}.`);
  }
  return { message: action === 'buy' ? 'This item is unavailable or you need more supply credits.' : 'Buy this item before equipping it.' };
}
