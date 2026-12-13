import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';
import { getMakkahCommitmentDate } from './makkah-time';

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerScheduleItem {
  key: PrayerKey;
  label: string;
  timestampMs: number;
  timeFormatted: string;
}

export interface NextPrayerInfo {
  key: PrayerKey;
  label: string;
  timestampMs: number;
  timeFormatted: string;
}

export interface MakkahPrayerSchedule {
  prayers: PrayerScheduleItem[];
  nextPrayer: NextPrayerInfo;
}

const MAKKAH_COORDS = new Coordinates(21.4225, 39.8262);

const TIME_FORMATTER = new Intl.DateTimeFormat('ar-SA', {
  timeZone: 'Asia/Riyadh',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const PRAYER_LABELS: Record<PrayerKey, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

function makkahNoonForDate(date: Date): Date {
  const dateStr = getMakkahCommitmentDate(date);
  return new Date(`${dateStr}T09:00:00Z`);
}

export function getMakkahPrayerSchedule(now: Date): MakkahPrayerSchedule {
  const params = CalculationMethod.UmmAlQura();
  const baseDate = makkahNoonForDate(now);
  const times = new PrayerTimes(MAKKAH_COORDS, baseDate, params);

  const prayers: PrayerScheduleItem[] = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).map(
    (key) => {
      const d = times[key];
      return {
        key,
        label: PRAYER_LABELS[key],
        timestampMs: d.getTime(),
        timeFormatted: TIME_FORMATTER.format(d),
      };
    },
  );

  const nowMs = now.getTime();
  const upcomingToday = prayers.find((p) => p.timestampMs > nowMs);

  if (upcomingToday) {
    return {
      prayers,
      nextPrayer: { ...upcomingToday },
    };
  }

  const tomorrowNoon = new Date(baseDate.getTime() + 86_400_000);
  const tomorrowTimes = new PrayerTimes(MAKKAH_COORDS, tomorrowNoon, params);
  const tomorrowFajr = tomorrowTimes.fajr;

  return {
    prayers,
    nextPrayer: {
      key: 'fajr',
      label: PRAYER_LABELS.fajr,
      timestampMs: tomorrowFajr.getTime(),
      timeFormatted: TIME_FORMATTER.format(tomorrowFajr),
    },
  };
}
