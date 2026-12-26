export function formatDateTimeShort(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${month}.${day} ${hour}:${minute}`;
}

export function formatMonthDay(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(new Date(timestamp));
}

export function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
}

export function localDayKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(
    2,
    '0',
  )}`;
}

export function todayParts(): { day: string; monthYear: string; weekday: string } {
  const now = new Date();
  return {
    day: String(now.getDate()).padStart(2, '0'),
    monthYear: new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' }).format(now),
    weekday: new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(now),
  };
}

/** Current consecutive-day streak, ending with today or yesterday. */
export function currentStreak(timestamps: number[]): number {
  if (timestamps.length === 0) return 0;
  const days = new Set(timestamps.map(localDayKey));
  const sorted = [...days].sort().reverse();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = localDayKey(today.getTime());
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = localDayKey(yesterday.getTime());
  if (sorted[0] !== todayKey && sorted[0] !== yesterdayKey) return 0;
  let streak = 1;
  let cursor = new Date(sorted[0]);
  for (let i = 1; i < sorted.length; i += 1) {
    cursor = new Date(cursor);
    cursor.setDate(cursor.getDate() - 1);
    if (sorted[i] === localDayKey(cursor.getTime())) streak += 1;
    else break;
  }
  return streak;
}
