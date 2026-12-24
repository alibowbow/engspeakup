import type { Scenario } from '../types';

export interface CategoryMeta {
  /** Raw category key used inside scenario data. */
  key: string;
  /** Korean display label. */
  label: string;
  /** Friendly emoji used across cards, chips and the picker. */
  emoji: string;
  /** Strong brand color for the category. */
  color: string;
  /** Soft tinted background that pairs with `color`. */
  soft: string;
}

/**
 * Visual identity for every scenario category. Keeping it in one place lets the
 * whole app share consistent colors / emoji without scattering hex codes.
 */
export const CATEGORY_META: CategoryMeta[] = [
  { key: 'Everyday', label: '일상', emoji: '☕', color: '#f59e0b', soft: '#fff7ea' },
  { key: 'Food', label: '음식·맛집', emoji: '🍜', color: '#ea580c', soft: '#fff1e8' },
  { key: 'Shopping', label: '쇼핑', emoji: '🛍️', color: '#db2777', soft: '#fdeef6' },
  { key: 'Travel', label: '여행', emoji: '✈️', color: '#0ea5e9', soft: '#ecfbff' },
  { key: 'Health', label: '건강·병원', emoji: '🩺', color: '#0d9488', soft: '#e8f8f6' },
  { key: 'Home', label: '집·이사', emoji: '🏠', color: '#a16207', soft: '#fbf4e2' },
  { key: 'Money', label: '돈·행정', emoji: '🏦', color: '#4d7c0f', soft: '#f2f8e6' },
  { key: 'Phone', label: '전화·온라인', emoji: '📞', color: '#0284c7', soft: '#e9f6fd' },
  { key: 'School', label: '학교·유학', emoji: '🎓', color: '#4f46e5', soft: '#eef0ff' },
  { key: 'Career', label: '직장', emoji: '💼', color: '#7c5cff', soft: '#f1eeff' },
  { key: 'Interview', label: '면접·이직', emoji: '🤝', color: '#6d28d9', soft: '#f3edff' },
  { key: 'Service', label: '알바·접객', emoji: '🧑‍🍳', color: '#c2410c', soft: '#fff1ea' },
  { key: 'Social', label: '친구·모임', emoji: '🥂', color: '#ec4899', soft: '#fdeef6' },
  { key: 'Love', label: '연애', emoji: '💕', color: '#e11d48', soft: '#fff0f3' },
  { key: 'Family', label: '가족·육아', emoji: '👨‍👩‍👧', color: '#16a34a', soft: '#ebf9ef' },
  { key: 'Hobby', label: '운동·취미', emoji: '⚽', color: '#15803d', soft: '#eaf8ee' },
  { key: 'Culture', label: '문화·팬', emoji: '🎬', color: '#9333ea', soft: '#f6edff' },
  { key: 'Opinion', label: '생각·토론', emoji: '💬', color: '#2563eb', soft: '#ebf2ff' },
  { key: 'Emergency', label: '긴급·사고', emoji: '🚨', color: '#dc2626', soft: '#fef0f0' },
  { key: 'Story', label: '상상·모험', emoji: '🐉', color: '#7e22ce', soft: '#f5edff' },
  { key: 'High Stakes', label: '고난도', emoji: '🎯', color: '#ef4444', soft: '#fef0f0' },
  { key: 'Custom Lab', label: '커스텀', emoji: '🧪', color: '#10b981', soft: '#e9fbf3' },
];

const FALLBACK_CATEGORY: CategoryMeta = {
  key: 'Everyday',
  label: '기타',
  emoji: '💬',
  color: '#6366f1',
  soft: '#eef0ff',
};

const CATEGORY_BY_KEY = new Map(CATEGORY_META.map((meta) => [meta.key, meta]));

export function categoryMeta(key: string): CategoryMeta {
  return CATEGORY_BY_KEY.get(key) ?? { ...FALLBACK_CATEGORY, key, label: key };
}

export interface DifficultyMeta {
  label: string;
  level: number;
  color: string;
  soft: string;
}

export const DIFFICULTY_META: Record<Scenario['difficulty'], DifficultyMeta> = {
  Starter: { label: '입문', level: 1, color: '#10b981', soft: '#e9fbf3' },
  Builder: { label: '기초', level: 2, color: '#0ea5e9', soft: '#ecfbff' },
  Momentum: { label: '실전', level: 3, color: '#7c5cff', soft: '#f1eeff' },
  Mastery: { label: '고급', level: 4, color: '#ef4444', soft: '#fef0f0' },
};

export function difficultyMeta(value: Scenario['difficulty']): DifficultyMeta {
  return DIFFICULTY_META[value] ?? DIFFICULTY_META.Starter;
}
