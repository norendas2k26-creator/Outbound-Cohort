export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToLocalDate(days: number, from: Date = new Date()): string {
  const copy = new Date(from);
  copy.setDate(copy.getDate() + days);
  return getLocalDateString(copy);
}

export function isIsoTimestampToday(isoTimestamp: string | null): boolean {
  if (!isoTimestamp) return false;
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return false;
  return getLocalDateString(parsed) === getLocalDateString();
}

export function countTouchesLoggedToday(
  leads: ReadonlyArray<{
    touch1At: string | null;
    touch2At: string | null;
    touch3At: string | null;
  }>
): number {
  let count = 0;
  for (const lead of leads) {
    if (isIsoTimestampToday(lead.touch1At)) count += 1;
    if (isIsoTimestampToday(lead.touch2At)) count += 1;
    if (isIsoTimestampToday(lead.touch3At)) count += 1;
  }
  return count;
}
