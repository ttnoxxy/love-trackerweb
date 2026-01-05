
export type Language = 'en' | 'ru';

export type MilestoneType = 'small' | 'big' | 'custom';
export type CoupleMode = 'SOLO' | 'TOGETHER';
export type EventType = 'anniversary' | 'vacation' | 'holiday' | 'custom';
export type MemoryContentType = 'photo' | 'audio' | 'video' | 'text';

export interface Milestone {
  day: number; // The target day count from start date
  title: string;
  description: string;
  type: MilestoneType;
  date?: string; // For custom events that happen on a specific calendar date
  eventType?: EventType;
}

export interface CustomEvent {
  id: string;
  title: string;
  date: string; // ISO Date YYYY-MM-DD
  type: EventType;
  reminderDays?: number[]; // За сколько дней напоминать (например, [7, 3, 1])
  isRecurring?: boolean; // Повторяющееся событие (годовщина)
}

export interface Reaction {
  emoji: string;
  authorId: string;
  timestamp: string; // ISO
}

export interface Memory {
  id: string;
  date: string; // ISO string
  dayCount: number;
  imageUrl?: string; // Для фото
  audioUrl?: string; // Для аудио
  videoUrl?: string; // Для видео
  content?: string; // Универсальное поле для любого контента
  contentType?: MemoryContentType; // Тип контента
  note?: string; // Legacy: для обратной совместимости
  noteA?: string; // Author A note (новое)
  noteB?: string; // Author B note (новое)
  authorA?: string; // User ID автора A
  authorB?: string; // User ID автора B
  milestoneReached?: boolean;
  isPrivate?: boolean; // Секретное/скрытое воспоминание
  lockedUntil?: string; // ISO timestamp когда откроется
  reactions?: Reaction[]; // Эмодзи-реакции
}

export type StoryFilter = 'all' | 'photos' | 'notes' | 'milestones';

export interface UserSettings {
  startDate: string | null;
  language: Language;
  customEvents: CustomEvent[];
  // Shared Space Logic
  coupleMode: CoupleMode;
  inviteCode: string | null;
  partnerName?: string;
  isConnected: boolean;
}

export enum Tab {
  HOME = 'HOME',
  TIMELINE = 'TIMELINE',
  SETTINGS = 'SETTINGS',
  CALENDAR = 'CALENDAR' // Новый таб для календаря
}
