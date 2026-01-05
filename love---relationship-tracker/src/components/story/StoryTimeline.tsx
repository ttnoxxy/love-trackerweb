import React, { useMemo, useState, useEffect } from 'react';
import { Memory, StoryFilter, Language } from '../../types';
import StoryHeader from './StoryHeader';
import MonthSection from './MonthSection';
import { X } from 'lucide-react';

interface StoryTimelineProps {
  memories: Memory[];
  language: Language;
  userUid: string | null;
  isConnected: boolean;
  onAddClick: () => void;
  onAddPartnerNote: (memoryId: string, text: string) => Promise<void>;
  onInviteClick?: () => void;
  onDeleteMemory?: (id: string) => void;
}

const StoryTimeline: React.FC<StoryTimelineProps> = ({
  memories,
  language,
  userUid,
  isConnected,
  onAddClick,
  onAddPartnerNote,
  onInviteClick,
  onDeleteMemory,
}) => {
  const [activeFilter, setActiveFilter] = useState<StoryFilter>('all');
  const [fullscreenPhotoUrl, setFullscreenPhotoUrl] = useState<string | null>(null);

  // Группировка и фильтрация
  const groupedMemories = useMemo(() => {
    const filtered = memories.filter((memory) => {
      switch (activeFilter) {
        case 'photos': return !!memory.imageUrl;
        case 'notes': return !!(memory.noteA || memory.noteB || memory.note);
        case 'milestones': return !!memory.milestoneReached;
        default: return true;
      }
    });

    const sorted = [...filtered].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const grouped = new Map<string, Memory[]>();
    sorted.forEach((memory) => {
      const monthKey = new Date(memory.date).toLocaleDateString(
        language === 'ru' ? 'ru-RU' : 'en-US', 
        { month: 'long', year: 'numeric' }
      );
      if (!grouped.has(monthKey)) grouped.set(monthKey, []);
      grouped.get(monthKey)!.push(memory);
    });

    return grouped;
  }, [memories, activeFilter, language]);

  // Управление скроллом при просмотре фото
  
  useEffect(() => {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
    }
      });
    },
    { threshold: 0.1 }
  );

  document.querySelectorAll('.reveal-card').forEach(card => observer.observe(card));
  
  return () => observer.disconnect();
}, [activeFilter, memories]); // Перезапускать при фильтрации

  useEffect(() => {
    if (fullscreenPhotoUrl) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [fullscreenPhotoUrl]);

  return (
    <div 
      className="flex flex-col w-full max-w-[480px] mx-auto min-h-screen relative"
      style={{
        background: 'linear-gradient(to bottom, #f5ede4 0%, #f0d4c4 50%, #e8ddd4 100%)'
      }}
    >
      {/* Sticky Header с эффектом стекла */}
      <StoryHeader
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        language={language}
        isConnected={isConnected}
        onInviteClick={onInviteClick}
      />

      <div className="px-6 pt-6 pb-32 relative">
        {groupedMemories.size === 0 ? (
          <div className="text-center py-24 transition-opacity duration-200 ease-out">
            <p className="font-sans font-light text-sm text-[#2d2a29]/50 tracking-wide mb-6">
              {language === 'ru' ? 'История еще пишется' : 'History is being written'}
            </p>
            <button
              onClick={onAddClick}
              className="px-6 py-3 rounded-full bg-white/40 backdrop-blur-md border border-white/60 text-[#2d2a29]/80 font-light text-sm tracking-widest hover:bg-white/60 transition-all duration-200 ease-out active:scale-95"
            >
              {language === 'ru' ? 'ДОБАВИТЬ ПЕРВЫЙ МОМЕНТ' : 'ADD FIRST MOMENT'}
            </button>
          </div>
        ) : (
          <div className="space-y-12 transition-opacity duration-200 ease-out">
            {Array.from(groupedMemories.entries()).map(([monthKey, monthMemories]) => (
            <MonthSection
              key={monthKey}
              monthKey={monthKey}
              memories={monthMemories}
              language={language}
              userUid={userUid}
              isConnected={isConnected}
                onPhotoClick={setFullscreenPhotoUrl}
              onAddPartnerNote={onAddPartnerNote}
                onDelete={onDeleteMemory}
            />
            ))}
          </div>
        )}
      </div>

      {/* Полноэкранный просмотр */}
      {fullscreenPhotoUrl && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center"
          onClick={() => setFullscreenPhotoUrl(null)}
          style={{ 
            opacity: 0,
            animation: 'fadeIn 200ms ease-out forwards'
          }}
        >
          <style>{`
            @keyframes fadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
          `}</style>
          <button className="absolute top-8 right-8 text-white/70 hover:text-white transition-colors duration-200 ease-out">
            <X size={28} strokeWidth={1.5} />
          </button>
          <img
            src={fullscreenPhotoUrl}
            alt="Memory"
            className="max-w-[95%] max-h-[85vh] object-contain shadow-2xl rounded-sm"
            onClick={(e) => e.stopPropagation()}
            style={{
              opacity: 0,
              animation: 'fadeIn 200ms ease-out 50ms forwards'
            }}
          />
        </div>
      )}
    </div>
  );
};

export default StoryTimeline;