import type { Session } from '../types';
import { spokenMinutes } from './text';

/** The local calendar day of a time, as YYYY-MM-DD. */
export function dayKey(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function daysBefore(date: Date, count: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - count);
  return result;
}

/** Minutes the learner spoke on each day, from the time of each of their turns. */
export function minutesByDay(sessions: Session[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const session of sessions) {
    for (const message of session.messages) {
      if (message.role !== 'user') continue;
      const key = dayKey(message.createdAt);
      days.set(key, (days.get(key) ?? 0) + spokenMinutes(message.text));
    }
  }
  return days;
}

/** Days in a row with practice, ending today or yesterday (today may still come). */
export function streakDays(days: Map<string, number>, today = new Date()): number {
  let offset = days.has(dayKey(today)) ? 0 : 1;
  let total = 0;
  while (days.has(dayKey(daysBefore(today, offset)))) {
    total += 1;
    offset += 1;
  }
  return total;
}

export interface DayMinutes {
  key: string;
  label: string;
  minutes: number;
  isToday: boolean;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** The last seven days, oldest first. */
export function lastWeek(days: Map<string, number>, today = new Date()): DayMinutes[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = daysBefore(today, 6 - index);
    const key = dayKey(date);
    return { key, label: WEEKDAYS[date.getDay()], minutes: days.get(key) ?? 0, isToday: index === 6 };
  });
}

/** "12분", or "1분 미만" for a little practice. */
export const formatMinutes = (minutes: number) => (minutes > 0 && minutes < 1 ? '1분 미만' : `${Math.round(minutes)}분`);
