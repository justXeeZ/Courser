export function parseWeekRangeBounds(weekRange?: string): { from: string; to: string } {
  if (!weekRange) return { from: '', to: '' };
  const match = weekRange.trim().match(/^Weeks?\s+([1-9]\d*)(?:\s*[-–]\s*([1-9]\d*))?$/i);
  if (!match) return { from: '', to: '' };
  return {
    from: match[1] ?? '',
    to: match[2] ?? '',
  };
}

export function formatWeekRangeBounds(fromStr: string, toStr: string): string | undefined {
  const fromTrim = fromStr.trim();
  if (!fromTrim || !/^[1-9]\d*$/.test(fromTrim)) return undefined;
  const fromNum = Number(fromTrim);
  const toTrim = toStr.trim();
  if (!toTrim || !/^[1-9]\d*$/.test(toTrim)) {
    return `Week ${fromNum}`;
  }
  const toNum = Number(toTrim);
  if (toNum === fromNum) {
    return `Week ${fromNum}`;
  }
  return `Week ${fromNum}-${toNum}`;
}
