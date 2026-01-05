import React from 'react';
import { Memory } from '../../types';
import { Trash2 } from 'lucide-react';

interface LockedMomentCardProps {
  memory: Memory;
  language: 'en' | 'ru';
  userUid: string | null;
  onDelete?: (id: string) => void;
}

const LockedMomentCard: React.FC<LockedMomentCardProps> = ({ memory, language, userUid, onDelete }) => {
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
  const getAvatarInitial = () => {
    if (memory.authorA === userUid) return language === 'ru' ? 'Я' : 'ME';
    return language === 'ru' ? 'Т' : 'U';
  };

  const getLockedMessage = (): string => {
    if (!memory.lockedUntil) return '';
    const hoursUntil = (new Date(memory.lockedUntil).getTime() - Date.now()) / (1000 * 60 * 60);
    
    if (language === 'ru') {
      if (hoursUntil < 6) return 'Почти время';
      if (hoursUntil < 12) return 'Совсем скоро';
      return 'Откроется завтра';
    } else {
      if (hoursUntil < 6) return 'Almost time';
      if (hoursUntil < 12) return 'Very soon';
      return 'Opens tomorrow';
    }
  };

  const isEncrypted = typeof memory.imageUrl === 'string' && memory.imageUrl.trim().startsWith('{') && memory.imageUrl.includes('encrypted');

  return (
    <div className="relative mb-16 transition-all duration-200 ease-out">
      {/* Здесь мы НЕ добавляем точку, так как она уже рисуется в MonthSection. 
          Сама карточка становится визуально "тише", чтобы подчеркнуть её закрытость.
      */}
      
      <div className="flex flex-col gap-4">
        <div className="relative w-full aspect-[4/5] rounded-[32px] overflow-hidden bg-white/10 border border-white/30 shadow-sm group">
        {memory.imageUrl && !isEncrypted && (
          <>
              {/* Глубокий блюр для создания эффекта матового стекла */}
            <img 
              src={memory.imageUrl} 
              alt="Locked memory" 
                className="w-full h-full object-cover blur-[40px] scale-110 opacity-60 transition-transform duration-200 ease-out group-hover:scale-125"
            />
              
              {/* Центрированное сообщение */}
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8">
                <div className="w-10 h-[1px] bg-white/40 mb-6" />
                <p className="text-[#2d2a29]/60 text-[13px] font-light tracking-[0.2em] uppercase text-center leading-relaxed">
                {getLockedMessage()}
              </p>
                <div className="w-10 h-[1px] bg-white/40 mt-6" />
              </div>
              
              {/* Аватар того, кто скрыл момент */}
              {memory.authorA && (
                <div className="absolute bottom-4 right-4 w-7 h-7 rounded-full bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center">
                  <span className="text-white text-[10px] font-light opacity-80">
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
          )}

          {/* Overlay для пустых/зашифрованных состояний */}
          {(!memory.imageUrl || isEncrypted) && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/5">
               <p className="text-[#2d2a29]/30 text-[10px] tracking-widest uppercase italic">
                  {language === 'ru' ? 'Секретный момент' : 'Secret moment'}
               </p>
            </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default LockedMomentCard;