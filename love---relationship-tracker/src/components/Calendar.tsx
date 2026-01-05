import React, { useMemo } from 'react';
import { UserSettings, CustomEvent } from '../types';
import { calculateDaysTogether } from '../utils/dateLogic';
import { translations } from '../utils/translations';
import { Calendar as CalendarIcon, Heart, Plane, Sparkles, Clock } from 'lucide-react';

interface CalendarProps {
  settings: UserSettings;
  onEventClick?: (event: CustomEvent) => void;
}

const Calendar: React.FC<CalendarProps> = ({ settings, onEventClick }) => {
  const t = translations[settings.language];

  // Получаем все события на ближайшие 3 месяца
  const upcomingEvents = useMemo(() => {
    if (!settings.startDate) return [];

    const events: Array<CustomEvent & { daysUntil: number; isToday: boolean; isPast: boolean }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Добавляем годовщины (если событие повторяющееся)
    settings.customEvents.forEach(event => {
      const eventDate = new Date(event.date);
      eventDate.setHours(0, 0, 0, 0);
      
      // Если событие повторяющееся, добавляем годовщины
      if (event.isRecurring) {
        const currentYear = today.getFullYear();
        for (let year = currentYear; year <= currentYear + 1; year++) {
          const anniversaryDate = new Date(eventDate);
          anniversaryDate.setFullYear(year);
          
          const daysUntil = Math.ceil((anniversaryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysUntil >= -7 && daysUntil <= 90) { // Показываем за неделю до и до 3 месяцев вперед
            events.push({
              ...event,
              daysUntil,
              isToday: daysUntil === 0,
              isPast: daysUntil < 0
            });
          }
        }
      } else {
        const daysUntil = Math.ceil((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysUntil >= -7 && daysUntil <= 90) {
          events.push({
            ...event,
            daysUntil,
            isToday: daysUntil === 0,
            isPast: daysUntil < 0
          });
        }
      }
    });

    // Сортируем по дате
    return events.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [settings.customEvents, settings.startDate]);

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'anniversary': return <Heart size={16} className="text-rose-500" />;
      case 'vacation': return <Plane size={16} className="text-sky-500" />;
      case 'holiday': return <Sparkles size={16} className="text-emerald-500" />;
      default: return <CalendarIcon size={16} className="text-brand-accent" />;
    }
  };

  const formatDaysUntil = (days: number, lang: string) => {
    if (days < 0) {
      return lang === 'ru' ? `${Math.abs(days)} дней назад` : `${Math.abs(days)} days ago`;
    } else if (days === 0) {
      return lang === 'ru' ? 'Сегодня!' : 'Today!';
    } else if (days === 1) {
      return lang === 'ru' ? 'Завтра' : 'Tomorrow';
    } else if (days <= 7) {
      return lang === 'ru' ? `Через ${days} дня` : `In ${days} days`;
    } else {
      return lang === 'ru' ? `Через ${days} дней` : `In ${days} days`;
    }
  };

  return (
    <div className="w-full max-w-[480px] mx-auto px-6 pt-12 pb-32">
      <h2 className="font-sans font-semibold text-2xl sm:text-3xl text-brand-text mb-8">{t.specialDates || 'Special Dates'}</h2>
      
      {upcomingEvents.length === 0 ? (
        <div className="bg-white/40 backdrop-blur-xl rounded-[32px] p-8 border border-white text-center">
          <CalendarIcon size={48} className="mx-auto mb-4 text-brand-sub/50" />
          <p className="text-brand-sub">{t.addEventDesc || 'Add special dates to see them here'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {upcomingEvents.map((event, index) => (
            <div
              key={`${event.id}-${index}`}
              onClick={() => onEventClick?.(event)}
              className={`bg-white/60 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-sm transition-all hover:shadow-md cursor-pointer ${
                event.isToday ? 'ring-2 ring-brand-accent' : ''
              } ${event.isPast ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <div className="mt-1">
                    {getEventIcon(event.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-brand-text">{event.title}</h3>
                      {event.isRecurring && (
                        <span className="text-[10px] font-mono uppercase text-brand-sub bg-brand-soft px-2 py-0.5 rounded">
                          {settings.language === 'ru' ? 'Повторяется' : 'Recurring'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-brand-sub">
                      <Clock size={12} />
                      <span>{formatDaysUntil(event.daysUntil, settings.language)}</span>
                      <span className="mx-1">•</span>
                      <span>{new Date(event.date).toLocaleDateString(settings.language === 'ru' ? 'ru-RU' : 'en-US', {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric'
                      })}</span>
                    </div>
                    {event.reminderDays && event.reminderDays.length > 0 && !event.isPast && (
                      <div className="mt-2 text-[10px] text-brand-sub">
                        {settings.language === 'ru' 
                          ? `Напоминания: за ${event.reminderDays.join(', ')} дней`
                          : `Reminders: ${event.reminderDays.join(', ')} days before`}
                      </div>
                    )}
                  </div>
                </div>
                {event.isToday && (
                  <div className="bg-brand-accent text-white text-[10px] font-bold uppercase px-2 py-1 rounded-full">
                    {settings.language === 'ru' ? 'СЕГОДНЯ' : 'TODAY'}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Calendar;

