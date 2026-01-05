import React from 'react';
import { Memory } from '../../types';
import { Trash2 } from 'lucide-react';

interface PhotoMomentCardProps {
  memory: Memory;
  language: 'en' | 'ru';
  userUid: string | null;
  onPhotoClick: (imageUrl: string) => void;
  onDelete?: (id: string) => void;
}

const PhotoMomentCard: React.FC<PhotoMomentCardProps> = ({ memory, language, userUid, onPhotoClick, onDelete }) => {
  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const message = language === 'ru' ? 'Удалить это воспоминание?' : 'Delete this memory?';
    if (window.confirm(message) && onDelete) {
      try {
        await onDelete(memory.id);
      } catch (error) {
        console.error('Ошибка при удалении:', error);
      }
    }
  };
  const isEncrypted = typeof memory.imageUrl === 'string' && memory.imageUrl.trim().startsWith('{') && memory.imageUrl.includes('encrypted');
  
  const note = memory.noteA || memory.note || '';
  
  const getAvatarInitial = () => {
    if (memory.authorA === userUid) return language === 'ru' ? 'Я' : 'ME';
    return language === 'ru' ? 'Т' : 'U';
  };

  const formatDateBadge = (dateStr: string): string => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const monthNames = language === 'ru' 
      ? ['ЯНВАРЯ', 'ФЕВРАЛЯ', 'МАРТА', 'АПРЕЛЯ', 'МАЯ', 'ИЮНЯ', 'ИЮЛЯ', 'АВГУСТА', 'СЕНТЯБРЯ', 'ОКТЯБРЯ', 'НОЯБРЯ', 'ДЕКАБРЯ']
      : ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    return `${day} ${monthNames[date.getMonth()]}`;
  };

  return (
    <div className="relative pl-12 mb-16 group transition-all duration-200 ease-out">
      
      {/* Точка привязки к Timeline Path */}
      <div className="absolute left-[-4.5px] top-6 w-[9px] h-[9px] rounded-full bg-white border border-[#2d2a29]/20 z-10 shadow-sm group-hover:scale-125 transition-transform duration-200 ease-out" />

      <div className="flex flex-col gap-5">
        
        {/* Фото-контейнер (Polaroid style) */}
        <div 
          className="relative w-full aspect-[4/5] rounded-[32px] overflow-hidden shadow-sm bg-white/20 border border-white/40 cursor-pointer active:scale-[0.98] transition-all duration-200 ease-out"
        onClick={() => {
          if (!isEncrypted && memory.imageUrl) {
            onPhotoClick(memory.imageUrl);
          }
        }}
      >
        {isEncrypted ? (
            <div className="absolute inset-0 flex items-center justify-center bg-stone-100/30 backdrop-blur-sm text-[#2d2a29]/40 text-[10px] tracking-widest uppercase">
            {language === 'ru' ? 'расшифровка…' : 'decrypting…'}
          </div>
        ) : memory.imageUrl ? (
          <>
            <img 
              src={memory.imageUrl} 
              alt="Memory" 
              loading="lazy"
                className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-110"
            />
            
              {/* Дата - элегантный бейдж */}
              <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/10 backdrop-blur-md rounded-full border border-white/20">
                <span className="text-white text-[10px] tracking-[0.2em] font-light uppercase">
                  {formatDateBadge(memory.date)}
              </span>
            </div>
            
              {/* Автор - минималистичный аватар */}
            {memory.authorA && (
                <div className="absolute bottom-4 right-4 w-7 h-7 rounded-full bg-white/30 backdrop-blur-md border border-white/50 flex items-center justify-center">
                  <span className="text-white text-[10px] font-light">
                  {getAvatarInitial()}
                </span>
              </div>
            )}

              {/* Кнопка удаления - видима на мобильных, появляется при hover на десктопе */}
              {onDelete && (
                <button
                  onClick={handleDelete}
                  className="absolute top-4 left-4 p-2 bg-black/20 backdrop-blur-md rounded-full text-white/80 hover:text-white hover:bg-black/30 opacity-60 md:opacity-0 md:group-hover:opacity-100 transition-all duration-200 ease-out touch-manipulation"
                  title={language === 'ru' ? 'Удалить' : 'Delete'}
                  aria-label={language === 'ru' ? 'Удалить' : 'Delete'}
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                </button>
              )}
          </>
        ) : null}
      </div>
      
        {/* Заметка - теперь она "дышит" на фоне, без белой плашки */}
      {note && !isEncrypted && (
          <div className="px-2 transition-opacity duration-200 ease-out">
            <p className="font-sans font-light text-[#2d2a29]/80 text-[15px] leading-relaxed italic tracking-wide">
              {note}
        </p>
          </div>
      )}
      </div>
    </div>
  );
};

export default PhotoMomentCard;