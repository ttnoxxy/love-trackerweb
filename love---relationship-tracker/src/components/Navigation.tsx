import React from 'react';
import { Tab, Language } from '../types';
import { Camera, Settings as SettingsIcon, History } from 'lucide-react';
import { translations } from '../utils/translations';

interface NavigationProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  onCameraClick: () => void;
  language?: Language;
}

const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab, onCameraClick, language = 'en' }) => {
  const t = translations[language];

  const getNavState = () => {
    switch (activeTab) {
      case Tab.TIMELINE:
        return { label: t.navHome, action: () => setActiveTab(Tab.HOME) };
      case Tab.CALENDAR:
        return { label: t.navHome, action: () => setActiveTab(Tab.HOME) };
      case Tab.SETTINGS:
        return { label: t.navBack, action: () => setActiveTab(Tab.HOME) };
      case Tab.HOME:
      default:
        return { label: t.navChronology, action: () => setActiveTab(Tab.TIMELINE) };
    }
  };

  const { label, action } = getNavState();

  return (
    <div className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4">
      <nav className="bg-[#2d2a29] pl-6 pr-2 py-2 rounded-full flex items-center gap-4 shadow-2xl shadow-black/40 pointer-events-auto backdrop-blur-md transition-all duration-500 ease-in-out">
        
        {/* Главная кнопка навигации */}
        <button 
          onClick={action}
          className="text-white font-sans text-[15px] font-medium tracking-wide hover:opacity-80 transition-opacity whitespace-nowrap min-w-[80px] text-left flex items-center gap-2"
        >
          {activeTab === Tab.HOME && <History size={18} className="text-white/70" />}
          {label}
        </button>

        {/* Настройки (только на главном, чтобы не дублировать “Back/Home” сценарии) */}
        {activeTab === Tab.HOME && (
           <button 
             onClick={() => setActiveTab(Tab.SETTINGS)}
             className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition-colors"
             title={t.settings}
             aria-label={t.settings}
           >
             <SettingsIcon size={18} />
           </button>
        )}

        {/* Кнопка Камеры - Сердце приложения */}
        {activeTab === Tab.HOME && (
          <button 
            onClick={onCameraClick}
            className="w-12 h-12 bg-white rounded-full flex items-center justify-center transform active:scale-95 transition-all shadow-lg text-[#2d2a29] hover:bg-brand-soft shrink-0"
          >
            <Camera size={20} strokeWidth={2} />
          </button>
        )}
      </nav>
    </div>
  );
};

export default Navigation;