export const phases = ['Reproduce', 'Diagnose', 'Repair', 'Debrief'];

export function newLab() {
  return { revision: 0, records: {} };
}

export function stepOf(record) {
  if (record?.closed) return phases.length;
  if (record?.repair) return 3;
  if (record?.diagnosed) return 2;
  if (record?.probes.some(({ mismatch }) => mismatch)) return 1;
  return 0;
}

export function closedCount(lab) {
  return Object.values(lab.records).filter(({ closed }) => closed).length;
}

export function patchLab(lab, incident, action, value) {
  const current = lab.records[incident.id] ?? { probes: [] };
  const step = stepOf(current);
  let next;
  let message;

  if (action === 'probe' && step < phases.length) {
    const { index, actual, passed } = value;
    if (!Number.isInteger(index) || !incident.probes[index]) return { message: 'Choose a probe for this incident.' };
    if (!current.probes.some((probe) => probe.index === index)) {
      next = { ...current, probes: [...current.probes, { index, actual, mismatch: !passed }] };
    }
    message = passed ? 'This input matches the contract. Try another probe.' : 'Failure reproduced. Use the actual and expected outputs to diagnose it.';
  }
  if (action === 'diagnose' && step === 1) {
    if (!Number.isInteger(value) || !incident.hypotheses[value]) return { message: 'Choose a cause to check.' };
    if (value === incident.cause) next = { ...current, diagnosed: true };
    message = incident.hypotheses[value].feedback;
  }
  if (action === 'repair' && step === 2) {
    next = { ...current, repair: { language: value } };
    message = 'All checks passed. Close the incident with a debrief.';
  }
  if (action === 'debrief' && step === 3) {
    const { choice, notes } = value;
    if (!Number.isInteger(choice) || !incident.protections[choice] || typeof notes !== 'string' || notes.length > 480) {
      return { message: 'Choose a safeguard and keep your note under 480 characters.' };
    }
    if (choice === incident.protection) {
      next = { ...current, closed: { notes: notes.trim(), time: Date.now() } };
    }
    message = next ? 'Incident closed and added to your shift log.' : 'Try a safeguard that would catch the specific failure you reproduced.';
  }
  return next
    ? { lab: { ...lab, revision: lab.revision + 1, records: { ...lab.records, [incident.id]: next } }, message }
    : { message: message ?? 'Complete the current step first.' };
}
