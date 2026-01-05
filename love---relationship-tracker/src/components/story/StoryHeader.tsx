import React from 'react';
import { StoryFilter } from '../../types';
import { ChevronRight } from 'lucide-react';

interface StoryHeaderProps {
  activeFilter: StoryFilter;
  onFilterChange: (filter: StoryFilter) => void;
  language: 'en' | 'ru';
  isConnected?: boolean;
  onInviteClick?: () => void;
}

const StoryHeader: React.FC<StoryHeaderProps> = ({ 
  activeFilter, 
  onFilterChange, 
  language,
  isConnected = false,
  onInviteClick
}) => {
  const filters: { key: StoryFilter; label: { en: string; ru: string } }[] = [
    { key: 'all', label: { en: 'All', ru: 'Все' } },
    { key: 'photos', label: { en: 'Photos', ru: 'Фото' } },
    { key: 'notes', label: { en: 'Notes', ru: 'Заметки' } },
    { key: 'milestones', label: { en: 'Milestones', ru: 'Вехи' } },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/10 backdrop-blur-xl border-b border-white/20 pointer-events-none">
      <div className="px-6 pt-6 pb-4 pointer-events-auto">
        {/* Статус и кнопка приглашения */}
        {!isConnected && (
          <div className="flex items-center justify-between mb-6">
            {/* Статус "Ждем партнера" */}
            <div className="flex items-center gap-2 bg-white/10 border border-white/40 rounded-full px-3 py-1.5">
              <div className="w-2 h-2 rounded-full bg-[#ffcc00]"></div>
              <span className="font-sans font-light text-[10px] uppercase tracking-[0.2em] text-[#2d2a29]">
                {language === 'ru' ? 'ЖДЕМ ПАРТНЕРА' : 'WAITING FOR PARTNER'}
              </span>
            </div>
            
            {/* Кнопка "Пригласить" */}
            {onInviteClick && (
              <button
                onClick={onInviteClick}
                className="flex items-center gap-1 text-[#2d2a29] hover:text-[#2d2a29]/70 transition-colors duration-200 ease-out"
              >
                <span className="font-sans font-light text-[10px] uppercase tracking-[0.2em]">
                  {language === 'ru' ? 'ПРИГЛАСИТЬ' : 'INVITE'}
                </span>
                <ChevronRight size={14} strokeWidth={1.5} />
              </button>
            )}
          </div>
        )}

        {/* Заголовок по центру */}
        <h2 className="font-sans font-light text-2xl text-[#2d2a29] mb-6 text-center tracking-wide">
          {language === 'ru' ? 'Наша история' : 'Our Story'}
        </h2>
        
        {/* Фильтры - минималистичный стиль */}
        <div className="flex gap-4 justify-center">
          {filters.map((filter) => (
            <button
              key={filter.key}
              onClick={() => onFilterChange(filter.key)}
              className={`font-sans font-light text-[10px] uppercase tracking-[0.2em] transition-all duration-200 ease-out ${
                activeFilter === filter.key
                  ? 'text-[#2d2a29] border-b border-[#2d2a29]'
                  : 'text-[#2d2a29]/40 hover:text-[#2d2a29]/60'
              }`}
            >
              {filter.label[language]}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};

export default StoryHeader;