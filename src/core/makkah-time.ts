const MAKKAH_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Riyadh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MAKKAH_ARABIC_DATE_FORMATTER = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
  timeZone: 'Asia/Riyadh',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function getMakkahCommitmentDate(date: Date): string {
  return MAKKAH_DATE_FORMATTER.format(date);
}

export function getMakkahDayOfWeek(date: Date): number {
  const dateStr = getMakkahCommitmentDate(date);
  return new Date(`${dateStr}T12:00:00Z`).getUTCDay();
}

export function formatMakkahArabicHeaderDate(date: Date): string {
  return MAKKAH_ARABIC_DATE_FORMATTER.format(date);
}
