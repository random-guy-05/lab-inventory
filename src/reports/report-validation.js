import { nextReportSigner, reportStages } from './report-signoffs.js';
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function reportChangeError(before, after, member, canSign, now = Date.now()) {
  const oldById = new Map(before.map((report) => [report.id, report]));
  const newIds = new Set(after.map((report) => report.id));
  if (before.some((item) => !newIds.has(item.id)) || after.length - before.length > 1) return 'Finalized reports cannot be deleted.';
  let changeCount = 0;
  for (const report of after) {
    const previous = oldById.get(report.id);
    if (!previous) {
      if (report.author !== member || report.signoffs?.length || !reportStages(report).every(({ member }) => canSign(member))) {
        return 'Choose current workspace editors to review and approve the report.';
      }
      changeCount++;
      continue;
    }
    const { signoffs, ...snapshot } = report;
    const { signoffs: oldSignoffs, ...oldSnapshot } = previous;
    if (!equal(snapshot, oldSnapshot)) return 'Finalized report content cannot be edited.';
    if (!equal(signoffs ?? [], oldSignoffs ?? [])) {
      const next = nextReportSigner(previous);
      const signature = signoffs?.at(-1);
      if (!next || !signature || next.member !== member || next.role !== signature.role || signature.member !== member ||
          !equal(signoffs.slice(0, -1), oldSignoffs ?? []) || Math.abs(now - Date.parse(signature.date)) > 30_000) {
        return 'Only the assigned member can sign the next review stage.';
      }
      changeCount++;
    }
  }
  return changeCount > 1 ? 'Save one report or sign-off at a time.' : '';
}
