export const incidents = [
  {
    id: 'ghost-zero', station: 'Harbor inlet', title: 'The vanishing zero',
    signal: 'Water level', unit: 'cm', topic: 'Data validation', severity: 'Routine',
    brief: 'The inlet gauge reports zero at its calibrated baseline. The console drops that reading and draws a gap. Maintenance messages use −999 to mark an unavailable sample.',
    contract: 'Return the readings with every −999 removed. Keep zero, other negative numbers, and the original order.',
    functionName: 'validReadings', parameters: 'samples', inputTypes: ['integer array'],
    starter: `function validReadings(samples) {
  return samples.filter(Boolean);
}`,
    probes: [
      { label: 'Ordinary readings', args: [[7, 11, 3]], expected: [7, 11, 3] },
      { label: 'Gauge crosses baseline', args: [[4, 0, -2]], expected: [4, 0, -2] },
      { label: 'No received samples', args: [[]], expected: [] },
    ],
    checks: [
      { label: 'Missing-value marker', args: [[-999, 4, 0, -999, -4]], expected: [4, 0, -4] },
      { label: 'All samples unavailable', args: [[-999, -999]], expected: [] },
    ],
    hypotheses: [
      { label: 'The validation rejects numeric zero as false.', feedback: 'Zero is falsy in JavaScript, but the gauge considers it a valid value.' },
      { label: 'Negative measurements are being rounded up.', feedback: 'Inspect the probe output. Negative values are present without being rounded.' },
      { label: 'The console sorts the readings before display.', feedback: 'The surviving readings keep their input order. Check which value disappeared.' },
    ],
    cause: 0,
    protections: ['Sort readings before storing them.', 'Test zero and the unavailable marker together.', 'Discard consecutive equal readings.'],
    protection: 1,
    lesson: 'Treat missing data as an explicit domain rule. Test a valid falsy value alongside the actual missing-value marker.',
  },
  {
    id: 'red-line', station: 'Outer breakwater', title: 'At the red line',
    signal: 'Wave height', unit: 'cm', topic: 'Boundary conditions', severity: 'Elevated',
    brief: 'The breakwater operator expects an alarm at 180 cm. The height trace reaches 180 and sits there for two samples. The alarm appears only when the next wave climbs higher.',
    contract: 'Return the index of the first reading at or above the alarm limit. Return −1 when no reading qualifies.',
    functionName: 'firstAlarm', parameters: 'heights, limit', inputTypes: ['integer array', 'integer'],
    starter: `function firstAlarm(heights, limit) {
  return heights.findIndex((height) => height > limit);
}`,
    probes: [
      { label: 'Wave stays below the line', args: [[96, 120, 159], 180], expected: -1 },
      { label: 'Step over the limit', args: [[120, 181, 188], 180], expected: 1 },
      { label: 'Wave touches the limit', args: [[120, 180, 180, 186], 180], expected: 1 },
    ],
    checks: [
      { label: 'Alarm on first sample', args: [[180], 180], expected: 0 },
      { label: 'No initial reading', args: [[], 180], expected: -1 },
    ],
    hypotheses: [
      { label: 'The alarm compares against the wrong units.', feedback: 'A wave of 181 cm alarms as expected. Look at the reading exactly at the configured limit.' },
      { label: 'The threshold comparison excludes equality.', feedback: 'The strict comparison skips the first sample that satisfies the alarm policy.' },
      { label: 'The scan starts at the last sample.', feedback: 'The scan checks from the start. The boundary case shows which reading the condition skips.' },
    ],
    cause: 1,
    protections: ['Test only the highest wave in the trace.', 'Round every reading to the nearest ten.', 'Test a value just below, exactly at, and just above the limit.'],
    protection: 2,
    lesson: 'Turn inclusive or exclusive language in the contract into examples on both sides of the boundary.',
  },
  {
    id: 'replay-burst', station: 'Relay tower', title: 'A packet comes back',
    signal: 'Packet count', unit: 'packets', topic: 'State tracking', severity: 'Elevated',
    brief: 'The relay retries packets after a brief outage. An older packet can arrive after several newer packets. The dashboard counts that late retry as a fresh measurement.',
    contract: 'Each packet is [sequence, reading]. Return the reading from the first arrival of each sequence, preserving arrival order.',
    functionName: 'uniquePackets', parameters: 'packets', inputTypes: ['integer matrix'],
    starter: `function uniquePackets(packets) {
  return packets
    .filter(([sequence], index) => index === 0 || sequence !== packets[index - 1][0])
    .map(([, reading]) => reading);
}`,
    probes: [
      { label: 'Immediate retry', args: [[[2, 40], [2, 41], [3, 43]]], expected: [40, 43] },
      { label: 'Retry after a newer packet', args: [[[2, 40], [3, 43], [2, 41]]], expected: [40, 43] },
      { label: 'Clean delivery', args: [[[4, 15], [1, 25], [5, 10]]], expected: [15, 25, 10] },
    ],
    checks: [
      { label: 'Multiple delayed retries', args: [[[0, -4], [1, 3], [0, 8], [1, 9], [2, 3]]], expected: [-4, 3, 3] },
      { label: 'No packets', args: [[]], expected: [] },
    ],
    hypotheses: [
      { label: 'The relay sorts packets by sequence.', feedback: 'Clean delivery can arrive out of sequence and retain its order. Check whether a seen sequence can return later.' },
      { label: 'Equal readings are discarded as duplicates.', feedback: 'Identity comes from the sequence field. The failing probe has different readings for the same sequence.' },
      { label: 'The code only remembers the immediately previous sequence.', feedback: 'Comparing neighbors handles back-to-back retries, but misses duplicates separated by another arrival.' },
    ],
    cause: 2,
    protections: ['Test a duplicate after an unrelated packet.', 'Sort packets by measurement value.', 'Test a retry only as the very next packet.'],
    protection: 0,
    lesson: 'When uniqueness is defined over the whole stream, remember every identity seen so far.',
  },
  {
    id: 'midnight-clock', station: 'Beacon clock', title: 'The midnight rewind',
    signal: 'Adjusted time', unit: 'min', topic: 'Time normalization', severity: 'Elevated',
    brief: 'The beacon sends minutes since midnight. After local midnight, the minute counter resets. The historical plot jumps backward instead of continuing onto the next day.',
    contract: 'Convert the readings to elapsed clock minutes from the first day’s midnight. Each drop between adjacent readings represents one midnight crossing. Equal readings are allowed.',
    functionName: 'unrollClock', parameters: 'minutes', inputTypes: ['integer array'],
    starter: `function unrollClock(minutes) {
  return minutes.map((minute, index) =>
    index > 0 && minute < minutes[index - 1] ? minute + 1440 : minute
  );
}`,
    probes: [
      { label: 'Same day', args: [[35, 90, 120]], expected: [35, 90, 120] },
      { label: 'First reading after midnight', args: [[1438, 1]], expected: [1438, 1441] },
      { label: 'Two readings after midnight', args: [[1438, 1, 5]], expected: [1438, 1441, 1445] },
    ],
    checks: [
      { label: 'Two midnights', args: [[1400, 7, 1439, 2, 7]], expected: [1400, 1447, 2879, 2882, 2887] },
      { label: 'Repeated minute', args: [[5, 5, 6]], expected: [5, 5, 6] },
    ],
    hypotheses: [
      { label: 'The clock uses seconds in the overnight readings.', feedback: 'Each raw input is in minutes. The first sample after midnight already has the right offset.' },
      { label: 'The offset is only applied on the crossing sample.', feedback: 'A day offset persists for all readings after a crossing, including when the next reading increases.' },
      { label: 'A repeated reading is treated as a new day.', feedback: 'The live code uses a strict less-than check. Compare the second sample after midnight with the first.' },
    ],
    cause: 1,
    protections: ['Test multiple readings after each midnight.', 'Round the readings to whole hours.', 'Remove overnight readings before processing.'],
    protection: 0,
    lesson: 'Once an event changes interpretation of later inputs, track that state through the entire scan.',
  },
  {
    id: 'quiet-channel', station: 'West current monitor', title: 'The quiet channel',
    signal: 'Smoothed current', unit: 'cm/s', topic: 'Rolling windows', severity: 'Elevated',
    brief: 'The current display smooths noisy samples. At startup it underestimates the current, although the trend settles once the sample buffer fills up.',
    contract: 'For each reading, return the floor of the mean of the latest width readings, including it. Use all available readings until the window fills. Width is a positive integer.',
    functionName: 'smoothCurrent', parameters: 'samples, width', inputTypes: ['integer array', 'integer'],
    starter: `function smoothCurrent(samples, width) {
  return samples.map((_, index) => {
    const window = samples.slice(Math.max(0, index - width + 1), index + 1);
    return Math.floor(window.reduce((sum, value) => sum + value, 0) / width);
  });
}`,
    probes: [
      { label: 'One sample per window', args: [[9, 12, 15], 1], expected: [9, 12, 15] },
      { label: 'Cold start', args: [[9, 12, 15], 3], expected: [9, 10, 12] },
      { label: 'Zero current', args: [[0, 0, 0], 3], expected: [0, 0, 0] },
    ],
    checks: [
      { label: 'Window slides', args: [[8, 14, 17, 5], 2], expected: [8, 11, 15, 11] },
      { label: 'Negative current', args: [[-3, -2], 4], expected: [-3, -3] },
    ],
    hypotheses: [
      { label: 'The rolling window ignores the newest reading.', feedback: 'A window of one returns the latest reading. Check what happens before the window is full.' },
      { label: 'Negative current is clamped to zero.', feedback: 'The startup issue also happens with positive readings and is independent of current direction.' },
      { label: 'The sum is always divided by the configured window width.', feedback: 'Until the buffer fills, divide by the number of readings that actually contributed to the sum.' },
    ],
    cause: 2,
    protections: ['Test only the last item in a full window.', 'Test the first few outputs with a window larger than the input.', 'Ignore readings while the buffer warms up.'],
    protection: 1,
    lesson: 'Separate the window’s capacity from its current length. Startup and steady state need different examples.',
  },
  {
    id: 'storm-queue', station: 'Storm gateway', title: 'The crowded window',
    signal: 'Packet arrivals', unit: 'packets', topic: 'Sliding windows', severity: 'Critical',
    brief: 'The gateway throttles when too many packets arrive within one observation window. During a storm, it treats the first packet of the next window as if it were still in the current one.',
    contract: 'Given sorted arrival timestamps and a positive span, find the maximum number of packets in any interval [start, start + span). The start is included and the end is excluded.',
    functionName: 'peakTraffic', parameters: 'arrivals, span', inputTypes: ['integer array', 'integer'],
    starter: `function peakTraffic(arrivals, span) {
  let start = 0;
  let peak = 0;
  for (let end = 0; end < arrivals.length; end++) {
    while (arrivals[end] - arrivals[start] > span) start++;
    peak = Math.max(peak, end - start + 1);
  }
  return peak;
}`,
    probes: [
      { label: 'Tightly clustered packets', args: [[1, 2, 3], 5], expected: 3 },
      { label: 'Arrival exactly on the end boundary', args: [[1, 3, 6], 5], expected: 2 },
      { label: 'Two isolated packets', args: [[1, 8], 5], expected: 1 },
    ],
    checks: [
      { label: 'Several arrivals share a timestamp', args: [[0, 2, 2, 5, 5, 5], 3], expected: 3 },
      { label: 'No traffic', args: [[], 5], expected: 0 },
    ],
    hypotheses: [
      { label: 'The window keeps a packet that lands on the end boundary.', feedback: 'An arrival exactly one span away belongs outside the half-open window. The condition keeps it.' },
      { label: 'Packets with the same timestamp are collapsed.', feedback: 'The gateway counts packets, not unique timestamps. Focus on the gap between the oldest and newest arrival.' },
      { label: 'The code rounds arrival timestamps.', feedback: 'The timestamps are already integers. The incorrect count comes from which boundary the window includes.' },
    ],
    cause: 0,
    protections: ['Use a much larger window for every input.', 'Sort again before scanning.', 'Test arrivals exactly one span apart.'],
    protection: 2,
    lesson: 'In a half-open interval, an arrival on the end boundary belongs to the next interval.',
  },
].map((incident) => ({ ...incident, tests: [...incident.probes, ...incident.checks] }));

export function findIncident(id) {
  return incidents.find((incident) => incident.id === id);
}
