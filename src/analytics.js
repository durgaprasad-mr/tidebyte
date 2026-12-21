import { credits, expeditionScore, isCleared, sectors } from './expedition.js';
import { closedCount, normalizeLab, stepOf } from './lab.js';

// Deterministic progress analytics over saved lab state. Pure and
// defensive: corrupt/legacy saves are normalized first, never thrown on.
export function progressAnalytics(rawLab) {
  const lab = normalizeLab(rawLab);
  const totalCases = sectors.reduce((sum, sector) => sum + sector.cases.length, 0);
  const closed = closedCount(lab);
  const trialsCleared = sectors.filter(({ id }) => isCleared(lab, id)).length;

  let probes = 0;
  let mismatchProbes = 0;
  let diagnosed = 0;
  let repaired = 0;
  for (const record of Object.values(lab.records)) {
    probes += record.probes.length;
    mismatchProbes += record.probes.filter((probe) => probe?.mismatch).length;
    if (record.diagnosed || stepOf(record) > 2) diagnosed += 1;
    if (record.repair || record.closed) repaired += 1;
  }

  const sectorProgress = sectors.map((sector) => {
    const sectorClosed = sector.cases.filter((id) => lab.records[id]?.closed).length;
    return {
      id: sector.id,
      name: sector.name,
      closed: sectorClosed,
      total: sector.cases.length,
      trialCleared: isCleared(lab, sector.id),
      complete: sectorClosed === sector.cases.length && isCleared(lab, sector.id),
    };
  });

  const units = totalCases + sectors.length;
  const unitsDone = closed + trialsCleared;
  return {
    closed,
    totalCases,
    trialsCleared,
    totalTrials: sectors.length,
    completionPercent: units ? Math.round((unitsDone / units) * 1000) / 10 : 0,
    score: expeditionScore(lab),
    credits: credits(lab),
    probes,
    // Share of probes that actually reproduced a failure; null until the
    // player has probed, rather than a misleading 0%.
    probeHitRate: probes ? Math.round((mismatchProbes / probes) * 1000) / 1000 : null,
    diagnosed,
    repaired,
    sectors: sectorProgress,
    nextSector: sectorProgress.find((sector) => !sector.complete)?.id ?? null,
  };
}
