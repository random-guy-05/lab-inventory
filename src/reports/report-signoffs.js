export function reportStages(report) {
  return [
    ['Writer', report.author],
    ['Reviewer', report.review?.reviewer],
    ['Approver', report.review?.approver],
  ].filter(([, member]) => member).map(([role, member]) => ({ role, member }));
}

export function nextReportSigner(report) {
  return reportStages(report)[(report.signoffs ?? []).length];
}

export function validReportReview(report) {
  if (report.review !== undefined && (!report.review || typeof report.review.reviewer !== 'string' ||
      typeof report.review.approver !== 'string' || (report.review.approver && !report.review.reviewer))) return false;
  const stages = reportStages(report);
  if (new Set(stages.map(({ member }) => member)).size !== stages.length) return false;
  const signoffs = report.signoffs ?? [];
  return Array.isArray(signoffs) && signoffs.length <= stages.length && signoffs.every((signature, index) =>
    signature?.role === stages[index].role && signature.member === stages[index].member &&
    typeof signature.date === 'string' && Number.isFinite(Date.parse(signature.date)));
}
