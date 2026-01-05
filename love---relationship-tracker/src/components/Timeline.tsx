import React, { memo } from 'react';
import { Memory, Language } from '../types';
import { formatDate } from '../utils/dateLogic';
import { translations } from '../utils/translations';
import { Plus, Trash2 } from 'lucide-react';

interface TimelineProps {
  memories: Memory[];
  language: Language;
  onAddClick: () => void;
  onDeleteMemory: (id: string) => void;
}

// Используем memo, чтобы не перерисовывать весь список при каждом чихе
const Timeline: React.FC<TimelineProps> = memo(({ memories, language, onAddClick, onDeleteMemory }) => {
  // Сортировка по дате (новые сверху)
  const sortedMemories = [...memories].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const t = translations[language];

  const handleDelete = (id: string) => {
    const message = language === 'ru' ? 'Удалить это воспоминание?' : 'Delete this memory?';
    if (window.confirm(message)) {
      onDeleteMemory(id);
    }
  };

  return (
    <div className="flex flex-col w-full max-w-[480px] mx-auto px-6 pt-10 pb-32">
      <header className="mb-10 flex justify-between items-baseline reveal">
        <h2 className="font-sans font-semibold text-xl text-brand-text">{t.chronology}</h2>
        <button 
            onClick={onAddClick}
            className="text-brand-accent hover:text-brand-text transition-colors p-2 -mr-2"
        >
            <Plus size={24} />
        </button>
      </header>

      <div className="flex flex-col gap-12 reveal delay-1">
        
        {sortedMemories.map((memory) => {
          const isEncrypted = typeof memory.imageUrl === 'string' && memory.imageUrl.trim().startsWith('{') && memory.imageUrl.includes('encrypted');
          return (
            <div key={memory.id} className="grid grid-cols-[60px_1fr] gap-6 items-start animate-in fade-in slide-in-from-bottom-4 duration-500">
                
                {/* Date Column - Sticky позволяет дате "залипать" при скролле фото */}
                <div className="font-mono text-xs text-brand-text/60 pt-2 leading-relaxed sticky top-10">
                    <div className="mb-1 text-[10px]">{formatDate(memory.date).toUpperCase().split(',')[0]}</div>
                    <div className="text-brand-accent font-bold">DAY {memory.dayCount}</div>
                </div>

                {/* Card Column */}
                <div className="relative group cursor-pointer">
                    <div 
                        className="w-full aspect-[4/5] bg-gray-100 rounded-[12px] overflow-hidden relative shadow-sm mb-3 border border-black/[0.03]"
                    >
                        {isEncrypted ? (
                          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 text-brand-sub text-xs font-mono">
                            decrypting…
                          </div>
                        ) : (
                        <img 
                            src={memory.imageUrl} 
                            alt="Memory" 
                            loading="lazy" // Ленивая загрузка для производительности
                            className="w-full h-full object-cover photo-filter transition-transform duration-700 group-hover:scale-105"
                        />
                        )}
                        
                        {/* Overlay Gradient для кнопки удаления */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

                        <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(memory.id);
                            }}
                            className="absolute top-2 right-2 p-2 bg-black/20 backdrop-blur-md rounded-full text-white/80 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>

                    {/* Caption */}
                    {memory.note && !isEncrypted && (
                        <p className="font-serif text-brand-text text-lg leading-snug italic px-1 opacity-90 border-l-2 border-brand-accent/20 pl-4">
                            "{memory.note}"
                        </p>
                    )}
                </div>
            </div>
          );
        })}
        
        {memories.length === 0 && (
            <div className="text-center py-20 border-2 border-dashed border-brand-sub/10 rounded-3xl">
                <p className="font-mono text-xs text-brand-sub opacity-70 uppercase tracking-widest mb-4">
                    {language === 'ru' ? 'ИСТОРИЯ ЕЩЕ ПИШЕТСЯ' : 'HISTORY IS BEING WRITTEN'}
                </p>
                <button 
                    onClick={onAddClick}
                    className="inline-flex items-center justify-center px-5 py-3 rounded-full bg-brand-accent text-white font-medium shadow-lg hover:brightness-105 transition-colors"
                >
                    {t.addMemory}
                </button>
            </div>
        )}
      </div>
    </div>
  );
});

export default Timeline;