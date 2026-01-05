import React, { useState } from 'react';
import { Memory } from '../../types';
import { X, Check, Trash2 } from 'lucide-react';

interface SharedMomentCardProps {
  memory: Memory;
  language: 'en' | 'ru';
  userUid: string | null;
  isConnected: boolean;
  onAddPartnerNote: (memoryId: string, text: string) => Promise<void>;
  onPhotoClick: (imageUrl: string) => void;
  onDelete?: (id: string) => void;
}

const SharedMomentCard: React.FC<SharedMomentCardProps> = ({ 
  memory, 
  language, 
  userUid, 
  isConnected,
  onAddPartnerNote,
  onPhotoClick,
  onDelete
}) => {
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
  const [isEditing, setIsEditing] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  
  // --- Логика обработки данных (твои исходные функции) ---
  
  const isEncrypted = typeof memory.imageUrl === 'string' && 
    memory.imageUrl.trim().startsWith('{') && 
    memory.imageUrl.includes('encrypted');

  const noteA = memory.noteA || memory.note || '';
  const noteB = memory.noteB || '';
  
  const canAddPartnerNote = isConnected && 
                           memory.authorA && 
                           memory.authorA !== userUid && 
                           !noteB && 
                           !isEncrypted;

  const handleSaveNote = async () => {
    if (!noteText.trim()) return;
    setIsSaving(true);
    try {
      await onAddPartnerNote(memory.id, noteText.trim());
      setIsEditing(false);
      setNoteText('');
    } catch (error) {
      console.error('Failed to save note:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const getAvatarInitial = (authorId: string | undefined) => {
    if (authorId === userUid) return language === 'ru' ? 'Я' : 'ME';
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

  // --- Рендеринг в новом дизайне ---

  return (
    <div className="relative pl-12 mb-16 group transition-all duration-200 ease-out">
      
      {/* Точка на вертикальной линии времени */}
      <div className="absolute left-[-4.5px] top-6 w-[9px] h-[9px] rounded-full bg-white border border-[#2d2a29]/20 z-10 shadow-sm group-hover:scale-125 transition-transform duration-200 ease-out" />

      <div className="flex flex-col gap-6">
        
        {/* Контейнер Фотографии */}
        <div 
          className="relative w-full aspect-[4/5] rounded-[32px] overflow-hidden shadow-sm bg-white/20 border border-white/40 cursor-pointer active:scale-[0.98] transition-all duration-200 ease-out"
        onClick={() => {
          if (!isEncrypted && memory.imageUrl) {
            onPhotoClick(memory.imageUrl);
          }
        }}
      >
        {isEncrypted ? (
            <div className="absolute inset-0 flex items-center justify-center bg-stone-100/50 backdrop-blur-sm text-[#2d2a29]/40 text-[10px] tracking-widest uppercase">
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
            
              {/* Дата (Бейдж) */}
              <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/10 backdrop-blur-md rounded-full border border-white/20">
                <span className="text-white text-[10px] tracking-[0.2em] font-light uppercase">
                  {formatDateBadge(memory.date)}
              </span>
            </div>
            
              {/* Инициал автора */}
            {memory.authorA && (
                <div className="absolute bottom-4 right-4 w-7 h-7 rounded-full bg-white/30 backdrop-blur-md border border-white/50 flex items-center justify-center shadow-sm">
                  <span className="text-white text-[10px] font-light">
                  {getAvatarInitial(memory.authorA)}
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
      
        {/* Секция заметок (Dual Note View) */}
        {!isEncrypted && (noteA || noteB || canAddPartnerNote) && (
          <div className="px-2 space-y-5 transition-opacity duration-200 ease-out">
            
            {/* Заметка Первого партнера */}
        {noteA && (
              <p className="font-sans font-light text-[#2d2a29]/80 text-[15px] leading-relaxed italic tracking-wide">
                {noteA}
            </p>
        )}
        
            {/* Разделитель между мыслями */}
            {noteA && (noteB || isEditing) && (
              <div className="w-12 h-[1px] bg-[#2d2a29]/5 mx-auto opacity-50" />
        )}
        
            {/* Заметка Второго партнера */}
        {noteB && (
              <p className="font-sans font-light text-[#2d2a29]/80 text-[15px] leading-relaxed italic tracking-wide">
                {noteB}
            </p>
        )}
        
            {/* Кнопка добавления (Промпт) */}
        {canAddPartnerNote && !isEditing && (
          <button
            onClick={() => setIsEditing(true)}
                className="text-[#2d2a29]/40 text-[13px] font-light italic hover:text-[#2d2a29]/60 transition-colors duration-200 ease-out tracking-wide underline-offset-4 decoration-[#2d2a29]/20"
          >
                {language === 'ru' ? 'Добавь свои впечатления...' : 'Add your impressions...'}
          </button>
        )}
        
            {/* Форма редактирования (Inline) */}
        {isEditing && (
              <div className="mt-2 space-y-4 transition-opacity duration-200 ease-out">
            <textarea
                  autoFocus
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={language === 'ru' ? 'Ваши впечатления...' : 'Your impressions...'}
                  className="w-full bg-white/40 backdrop-blur-sm border border-white/50 rounded-2xl p-4 text-[#2d2a29] font-light text-[15px] leading-relaxed focus:outline-none focus:ring-1 focus:ring-white/60 transition-all duration-200 ease-out shadow-inner resize-none"
              rows={3}
            />
                <div className="flex gap-2 justify-end">
              <button
                onClick={handleSaveNote}
                disabled={!noteText.trim() || isSaving}
                    className="p-2.5 bg-white/60 rounded-full text-stone-600 hover:bg-white/80 transition-all duration-200 ease-out active:scale-95 shadow-sm disabled:opacity-30"
              >
                    <Check size={18} />
              </button>
              <button
                    onClick={() => { setIsEditing(false); setNoteText(''); }} 
                    className="p-2.5 bg-white/20 rounded-full text-stone-400 hover:bg-white/40 transition-all duration-200 ease-out"
              >
                    <X size={18} />
              </button>
            </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SharedMomentCard;