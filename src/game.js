import { chapters, equipment } from './campaign.js';

export const rivals = [
  { name: 'The Lantern Warden', health: 90, armor: 5, ward: 2, attack: 14, reward: 35 },
  { name: 'The Archive Keeper', health: 114, armor: 4, ward: 8, attack: 19, reward: 50 },
  { name: 'The Tide Engine', health: 138, armor: 8, ward: 7, attack: 22, reward: 75 },
];

export const tactics = {
  strike: { name: 'Strike', description: 'Deal physical damage.' },
  channel: { name: 'Channel', description: 'Spend 1 Resolve to deal magic damage.' },
  brace: { name: 'Brace', description: 'Reduce incoming damage and gain 1 Resolve.' },
};

const intents = [
  { name: 'Sweep', kind: 'physical', power: 0 },
  { name: 'Saltflare', kind: 'magic', power: 3 },
  { name: 'Crushing blow', kind: 'physical', power: 7 },
];

export function newProgress() {
  return { solved: [], gold: 0, owned: [], equipped: {}, battles: [] };
}

export function playerStats(progress) {
  const rank = 1 + Math.floor(progress.solved.length / 3) + progress.battles.length;
  const stats = {
    rank, health: 65 + rank * 9, strength: 12 + rank * 3,
    armor: 2 + rank, magic: 17 + rank * 3, ward: 1 + rank,
  };
  for (const id of Object.values(progress.equipped)) {
    const gear = equipment.find((item) => item.id === id);
    if (!gear) continue;
    for (const [stat, bonus] of Object.entries(gear.bonuses)) stats[stat] += bonus;
  }
  return stats;
}

export function chapterOpen(progress, index) {
  return index === 0 || progress.battles.includes(index - 1);
}

export function canFight(progress, index) {
  const chapter = chapters[index];
  return Boolean(chapter && chapterOpen(progress, index) &&
    chapter.challenges.every(({ id }) => progress.solved.includes(id)));
}

export function itemAvailable(progress, item) {
  return chapterOpen(progress, item.chapter ?? 0);
}

export function applyGear(progress, action, id) {
  const item = equipment.find((entry) => entry.id === id);
  if (!item) return false;
  const owned = progress.owned.includes(id);
  if (action === 'buy' && itemAvailable(progress, item) && !owned && progress.gold >= item.price) {
    progress.gold -= item.price;
    progress.owned.push(id);
    return true;
  }
  if (action === 'equip' && owned) {
    if (progress.equipped[item.slot] === id) delete progress.equipped[item.slot];
    else progress.equipped[item.slot] = id;
    return true;
  }
  return false;
}

export function startBattle(progress, index) {
  const stats = playerStats(progress);
  const enemy = rivals[index];
  return { index, stats, enemy, health: stats.health, enemyHealth: enemy.health, resolve: 1, round: 0, moves: [], log: [] };
}

export function nextIntent(battle) {
  return intents[(battle.round + battle.index) % intents.length];
}

export function takeTurn(battle, action) {
  if (!Object.hasOwn(tactics, action) || battle.health <= 0 || battle.enemyHealth <= 0 ||
      (action === 'channel' && battle.resolve === 0)) return false;

  const intent = nextIntent(battle);
  const { enemy, stats } = battle;
  let dealt = 0;
  let taken = 0;
  if (action === 'brace') {
    battle.resolve = Math.min(3, battle.resolve + 1);
  } else if (action === 'strike') {
    dealt = Math.max(1, stats.strength - enemy.armor);
  } else {
    battle.resolve -= 1;
    dealt = Math.max(1, stats.magic - enemy.ward);
  }
  battle.enemyHealth = Math.max(0, battle.enemyHealth - dealt);
  if (battle.enemyHealth > 0) {
    const defense = intent.kind === 'physical' ? stats.armor : stats.ward;
    const impact = Math.max(1, enemy.attack + intent.power - defense);
    taken = action === 'brace' ? Math.ceil(impact / 3) : impact;
    battle.health = Math.max(0, battle.health - taken);
  }
  battle.round += 1;
  battle.moves.push(action);
  battle.log.unshift(`Round ${battle.round}: ${action === 'brace' ? 'You braced' : `You dealt ${dealt} damage`}${taken ? ` and took ${taken} damage` : ''}.`);
  return true;
}

export function awardBattle(progress, index, moves) {
  if (!canFight(progress, index) || !Array.isArray(moves) || !moves.length || moves.length > 120) return false;
  const battle = startBattle(progress, index);
  if (moves.some((action) => !takeTurn(battle, action)) || battle.enemyHealth > 0) return false;
  if (!progress.battles.includes(index)) {
    progress.battles.push(index);
    progress.gold += battle.enemy.reward;
  }
  return true;
}

export function awardSolve(progress, id) {
  const index = chapters.findIndex(({ challenges }) => challenges.some((challenge) => challenge.id === id));
  if (index < 0 || !chapterOpen(progress, index)) return false;
  const chapter = chapters[index];
  const challenge = chapter.challenges.find((entry) => entry.id === id);
  if (id === chapter.encounter.challenge &&
      !chapter.challenges.every((entry) => entry.id === id || progress.solved.includes(entry.id))) return false;
  if (!progress.solved.includes(id)) {
    progress.solved.push(id);
    progress.gold += challenge.reward;
  }
  return true;
}
