export const chapters = [
  {
    name: 'The Ember Coast', icon: 'flame', topic: 'Arrays & strings',
    description: 'The lighthouse at the edge of the world is losing its flame. Follow the coast, recover its signals, and bring the flame home.',
    lore: 'The lantern feeds on reflected daylight. Years ago, the watch fitted a second mirror beneath the cliffs so that its fire would never go out. Someone moved that mirror to point seaward, away from the tower.',
    encounter: { name: 'The Lantern Warden', description: 'An old guardian blocks the path to the lighthouse. Restore a fragmented distress signal to earn passage.', challenge: 'distress-signal' },
    challenges: [
      {
        id: 'signal-stones', title: 'Signal Stones', level: 'Easy', topic: 'Arrays', reward: 25,
        description: 'Each stone records the strength of a signal received on the coast. Return the indices of the two stones whose strengths add up to the target. The lower index should come first. Return an empty array when no pair exists. Each input has at most one valid pair.',
        functionName: 'signalStones', parameters: 'stones, target', tests: [
          { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
          { args: [[4, 3, 6], 9], expected: [1, 2] },
          { args: [[3, 3], 6], expected: [0, 1] },
          { args: [[-4, 1, 7, 9], 5], expected: [0, 3] },
          { args: [[2, 4], 12], expected: [] },
        ],
      },
      {
        id: 'tide-marks', title: 'Tide Marks', level: 'Easy', topic: 'Arrays', reward: 25,
        description: 'A scout records the tide once each hour. Count how many readings are strictly higher than both of their immediate neighbors. The first and last readings never count.',
        functionName: 'countPeaks', parameters: 'readings', tests: [
          { args: [[1, 3, 2, 4, 1]], expected: 2 },
          { args: [[1, 2, 3]], expected: 0 },
          { args: [[3, 6, 6, 2]], expected: 0 },
          { args: [[-2, -1, -4]], expected: 1 },
          { args: [[]], expected: 0 },
        ],
      },
      {
        id: 'smugglers-cipher', title: 'The Smuggler’s Cipher', level: 'Medium', topic: 'Strings', reward: 40,
        description: 'A smuggler has hidden a route in a string of lowercase letters. Return the length of the longest contiguous substring with no repeated letters.',
        functionName: 'longestRoute', parameters: 'signal', tests: [
          { args: ['abcaef'], expected: 5 },
          { args: ['zzzz'], expected: 1 },
          { args: ['pwwkew'], expected: 3 },
          { args: ['dvdf'], expected: 3 },
          { args: [''], expected: 0 },
        ],
      },
      {
        id: 'distress-signal', title: 'The Lantern Warden', level: 'Medium', topic: 'Strings', reward: 60,
        description: 'Repair the distress signal by compressing each consecutive run of letters. Write the letter followed by its run length, omitting the count when the length is one. Return the resulting string.',
        functionName: 'repairSignal', parameters: 'signal', tests: [
          { args: ['aaabbc'], expected: 'a3b2c' },
          { args: ['abc'], expected: 'abc' },
          { args: ['aabbaa'], expected: 'a2b2a2' },
          { args: ['zzzzzzzzzzzz'], expected: 'z12' },
          { args: [''], expected: '' },
        ],
      },
    ],
  },
  {
    name: 'The Salt Archives', icon: 'library-big', topic: 'Stacks & sets',
    description: 'The renewed beacon reveals a stairway into an archive beneath the tide. Recover the records before the water rises.',
    lore: 'The records describe a city whose streets flooded twice a day by design. Its builders used the current to turn a buried engine. The broken schedules in the archive show that somebody reversed its intake.',
    encounter: { name: 'The Archive Keeper', description: 'The vault will open when you restore the order of a damaged inventory.', challenge: 'archive-keeper' },
    challenges: [
      {
        id: 'sealed-scroll', title: 'The Sealed Scroll', level: 'Easy', topic: 'Stacks', reward: 25,
        description: 'The seal is intact when every opening bracket has a matching closing bracket in the correct order. The scroll contains only parentheses, square brackets, and braces. Return a boolean.',
        functionName: 'isSealed', parameters: 'scroll', tests: [
          { args: ['([]{})'], expected: true },
          { args: ['([)]'], expected: false },
          { args: [''], expected: true },
          { args: ['(()'], expected: false },
          { args: [']'], expected: false },
        ],
      },
      {
        id: 'drowned-ledger', title: 'The Drowned Ledger', level: 'Easy', topic: 'Sets', reward: 25,
        description: 'Identify which relics appear in both ledgers. Return each shared number once, in the order of its first appearance in the first ledger.',
        functionName: 'sharedRelics', parameters: 'first, second', tests: [
          { args: [[4, 2, 4, 7], [2, 4, 8]], expected: [4, 2] },
          { args: [[1, 2], [3, 4]], expected: [] },
          { args: [[0, -2, 1], [-2, 0, -2]], expected: [0, -2] },
          { args: [[], [1]], expected: [] },
          { args: [[6, 6], [6, 6]], expected: [6] },
        ],
      },
      {
        id: 'archive-keeper', title: 'The Archive Keeper', level: 'Medium', topic: 'Stacks', reward: 60,
        description: 'For each vault chamber, find the next chamber to its right with a strictly higher water level. Return the number of steps to reach it, or zero if it does not exist.',
        functionName: 'nextHigher', parameters: 'levels', tests: [
          { args: [[3, 4, 2, 6]], expected: [1, 2, 1, 0] },
          { args: [[5, 4, 3]], expected: [0, 0, 0] },
          { args: [[2, 2, 3]], expected: [2, 1, 0] },
          { args: [[9]], expected: [0] },
          { args: [[]], expected: [] },
        ],
      },
    ],
  },
  {
    name: 'The Sunken Crown', icon: 'crown', topic: 'Graphs & paths',
    description: 'The last recovered record charts a route to the city beneath the sea. Find a safe passage and uncover what silenced the coast.',
    lore: 'The engine was pulling the tide inward to protect a nursery of saltglass off the coast. You reset the gates to give the nursery a gentler current. The tide returned to its old rhythm, and at dawn the beacon shone again.',
    encounter: { name: 'The Tide Engine', description: 'Chart the shortest route through the city to reach its dormant engine.', challenge: 'tide-engine' },
    challenges: [
      {
        id: 'island-watch', title: 'Island Watch', level: 'Medium', topic: 'Graphs', reward: 40,
        description: 'The map is a rectangular array of arrays. A value of 1 marks land and 0 marks water. Count the islands. Land tiles connect across shared edges only.',
        functionName: 'countIslands', parameters: 'map', tests: [
          { args: [[[1, 1, 0], [0, 0, 1], [1, 0, 1]]], expected: 3 },
          { args: [[[1, 0], [0, 1]]], expected: 2 },
          { args: [[[0, 0], [0, 0]]], expected: 0 },
          { args: [[[1, 1, 1]]], expected: 1 },
          { args: [[]], expected: 0 },
        ],
      },
      {
        id: 'tide-engine', title: 'The Tide Engine', level: 'Medium', topic: 'Pathfinding', reward: 60,
        description: 'Return the fewest steps from the top-left cell to the bottom-right cell in a nonempty rectangular grid. A 0 is passable, a 1 is blocked, and moves are allowed only across shared edges. Return -1 if either endpoint is blocked or no route exists.',
        functionName: 'shortestRoute', parameters: 'grid', tests: [
          { args: [[[0, 0, 1], [1, 0, 0]]], expected: 3 },
          { args: [[[0, 1], [1, 0]]], expected: -1 },
          { args: [[[0]]], expected: 0 },
          { args: [[[1, 0]]], expected: -1 },
          { args: [[[0, 0], [0, 1]]], expected: -1 },
        ],
      },
    ],
  },
];

export const equipment = [
  { id: 'compass', name: 'Brass Compass', icon: 'compass', slot: 'Charm', price: 35, bonuses: { health: 14 }, description: 'A steady instrument for a coast that keeps changing.' },
  { id: 'lantern', name: 'Saltglass Lantern', icon: 'lamp', slot: 'Focus', price: 60, bonuses: { magic: 8, ward: 2 }, description: 'Its pale flame burns even beneath the tide.' },
  { id: 'cloak', name: 'Warden’s Cloak', icon: 'shield', slot: 'Armor', price: 70, bonuses: { armor: 5, ward: 4 }, description: 'Woven from the lighthouse’s old banners.' },
  { id: 'cutlass', name: 'Reef Cutlass', icon: 'swords', slot: 'Weapon', price: 45, bonuses: { strength: 7 }, description: 'A short blade with a nick in its salt-polished edge.' },
  { id: 'prism', name: 'Flood Prism', icon: 'lamp', slot: 'Focus', chapter: 1, price: 100, bonuses: { magic: 12, ward: 5 }, description: 'It gathers light from the smallest ripples.' },
  { id: 'plate', name: 'Tidal Plate', icon: 'shield', slot: 'Armor', chapter: 2, price: 120, bonuses: { health: 20, armor: 8, ward: 6 }, description: 'Laid in overlapping plates to let the tide flow over it.' },
];

export const challengeCount = chapters.reduce((total, chapter) => total + chapter.challenges.length, 0);
