import { languageNames } from './languages.js';

export const phases = ['Reproduce', 'Diagnose', 'Repair', 'Debrief'];

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function newLab() {
  return { revision: 0, records: {}, trials: {}, gear: { owned: [], equipped: {} } };
}

// Saved progress (browser storage or an older database row) may be missing
// fields added later, or be outright corrupt. Normalize it into the shape
// the rest of the app assumes instead of crashing on render.
export function normalizeLab(lab) {
  if (!isRecord(lab)) return newLab();
  const records = {};
  if (isRecord(lab.records)) {
    for (const [id, record] of Object.entries(lab.records)) {
      if (!isRecord(record)) continue;
      records[id] = { ...record, probes: Array.isArray(record.probes) ? record.probes.filter(isRecord) : [] };
    }
  }
  const gear = isRecord(lab.gear) ? lab.gear : {};
  return {
    ...lab,
    revision: Number.isInteger(lab.revision) && lab.revision >= 0 ? lab.revision : 0,
    records,
    trials: isRecord(lab.trials) ? lab.trials : {},
    gear: {
      owned: Array.isArray(gear.owned) ? gear.owned.filter((id) => typeof id === 'string') : [],
      equipped: isRecord(gear.equipped) ? gear.equipped : {},
    },
  };
}

export function stepOf(record) {
  if (record?.closed) return phases.length;
  if (record?.repair) return 3;
  if (record?.diagnosed) return 2;
  if (Array.isArray(record?.probes) && record.probes.some((probe) => probe?.mismatch)) return 1;
  return 0;
}

export function closedCount(lab) {
  if (!isRecord(lab?.records)) return 0;
  return Object.values(lab.records).filter((record) => record?.closed).length;
}

export function patchLab(lab, incident, action, value) {
  const records = isRecord(lab?.records) ? lab.records : {};
  const current = isRecord(records[incident.id]) ? records[incident.id] : { probes: [] };
  const probes = Array.isArray(current.probes) ? current.probes : [];
  const step = stepOf(current);
  let next;
  let message;

  if (action === 'probe' && step < phases.length) {
    const { index, actual, passed } = isRecord(value) ? value : {};
    if (!Number.isInteger(index) || !incident.probes[index]) return { message: 'Choose a probe for this incident.' };
    if (!probes.some((probe) => probe?.index === index)) {
      next = { ...current, probes: [...probes, { index, actual, mismatch: !passed }] };
    }
    message = passed ? 'This input matches the contract. Try another probe.' : 'Failure reproduced. Use the actual and expected outputs to diagnose it.';
  }
  if (action === 'diagnose' && step === 1) {
    if (!Number.isInteger(value) || !incident.hypotheses[value]) return { message: 'Choose a cause to check.' };
    if (value === incident.cause) next = { ...current, diagnosed: true };
    message = incident.hypotheses[value].feedback;
  }
  if (action === 'repair' && step === 2) {
    if (typeof value !== 'string' || !Object.hasOwn(languageNames, value)) {
      return { message: 'Choose a supported repair language.' };
    }
    next = { ...current, repair: { language: value } };
    message = 'All checks passed. Close the incident with a debrief.';
  }
  if (action === 'debrief' && step === 3) {
    const { choice, notes } = isRecord(value) ? value : {};
    if (!Number.isInteger(choice) || !incident.protections[choice] || typeof notes !== 'string' || notes.length > 480) {
      return { message: 'Choose a safeguard and keep your note under 480 characters.' };
    }
    if (choice === incident.protection) {
      next = { ...current, closed: { notes: notes.trim(), time: Date.now() } };
    }
    message = next ? 'Incident closed and added to your shift log.' : 'Try a safeguard that would catch the specific failure you reproduced.';
  }
  const revision = Number.isInteger(lab?.revision) && lab.revision >= 0 ? lab.revision : 0;
  return next
    ? { lab: { ...lab, revision: revision + 1, records: { ...records, [incident.id]: next } }, message }
    : { message: message ?? 'Complete the current step first.' };
}
