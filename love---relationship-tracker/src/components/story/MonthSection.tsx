import React from 'react';
import { Memory } from '../../types';
import PhotoMomentCard from './PhotoMomentCard';
import SharedMomentCard from './SharedMomentCard';
import LockedMomentCard from './LockedMomentCard';

interface MonthSectionProps {
  monthKey: string;
  memories: Memory[];
  language: 'en' | 'ru';
  userUid: string | null;
  isConnected: boolean;
  onPhotoClick: (imageUrl: string) => void;
  onAddPartnerNote: (memoryId: string, text: string) => Promise<void>;
  onDelete?: (id: string) => void;
}

const MonthSection: React.FC<MonthSectionProps> = ({ 
  monthKey, 
  memories, 
  language,
  userUid,
  isConnected,
  onPhotoClick,
  onAddPartnerNote,
  onDelete
}) => {
  // Проверка, заблокирован ли момент
  const isLocked = (memory: Memory): boolean => {
    if (!memory.isPrivate || !memory.lockedUntil) return false;
    return new Date(memory.lockedUntil) > new Date();
  };

  return (
    <div className="relative mb-12">
      {/* Вертикальная линия Timeline - проходит через все */}
      <div className="absolute left-[20px] top-0 bottom-0 w-[1px] bg-white/20"></div>
      
      {/* Month Divider - на линии слева, sticky при скролле */}
      <div className="sticky top-[80px] z-30 relative mb-6 pl-12 bg-gradient-to-b from-[#f5ede4] via-[#f5ede4]/95 to-transparent backdrop-blur-sm py-2 -ml-6 -mr-6 px-6">
        {/* Кружок на линии */}
        <div className="absolute left-[16px] top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full border-2 border-white/20"></div>
        {/* Название месяца */}
        <div className="text-[#2d2a29] text-xs font-light tracking-wide">
          {monthKey}
        </div>
      </div>
      
      {/* Воспоминания - справа от линии */}
      <div className="pl-12 space-y-8">
        {memories.map((memory) => {
            // Locked moment
            if (isLocked(memory)) {
              return (
              <div key={memory.id} className="relative">
                {/* Кружок на линии для каждого момента */}
                <div className="absolute -left-[44px] top-0 w-3 h-3 bg-white rounded-full border-2 border-white/20"></div>
                <LockedMomentCard
                  memory={memory}
                  language={language}
                  userUid={userUid}
                  onDelete={onDelete}
                />
              </div>
              );
            }
            
            // Shared moment (если есть автор И заметки, или есть noteB)
            if (isConnected && memory.authorA && (memory.noteA || memory.noteB || memory.note)) {
              return (
              <div key={memory.id} className="relative">
                {/* Кружок на линии для каждого момента */}
                <div className="absolute -left-[44px] top-0 w-3 h-3 bg-white rounded-full border-2 border-white/20"></div>
                <SharedMomentCard
                  memory={memory}
                  language={language}
                  userUid={userUid}
                  isConnected={isConnected}
                  onAddPartnerNote={onAddPartnerNote}
                  onPhotoClick={onPhotoClick}
                  onDelete={onDelete}
                />
              </div>
              );
            }
            
            // Regular photo moment
            return (
            <div key={memory.id} className="relative">
              {/* Кружок на линии для каждого момента */}
              <div className="absolute -left-[44px] top-0 w-3 h-3 bg-white rounded-full border-2 border-white/20"></div>
              <PhotoMomentCard
                memory={memory}
                language={language}
                userUid={userUid}
                onPhotoClick={onPhotoClick}
                onDelete={onDelete}
              />
            </div>
            );
          })}
      </div>
    </div>
  );
};

export default MonthSection;