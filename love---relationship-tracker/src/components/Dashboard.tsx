import React, { useEffect, useMemo, useState } from 'react';
import { UserSettings, Milestone } from '../types';
import { calculateDaysTogether, getNextMilestone, getDaysUntil, isBigMilestone, getTodayCustomEvent } from '../utils/dateLogic';
import { translations } from '../utils/translations';
import { Check, ChevronRight, Copy, Share2, Star, Heart, Plane, Sparkles, X } from 'lucide-react';
import { getInviteLink } from '../utils/inviteLink';

interface DashboardProps {
  settings: UserSettings;
  userUid: string | null;
  onSettingsClick: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ settings, userUid, onSettingsClick }) => {
  const [days, setDays] = useState<number>(0);
  const [showMilestoneOverlay, setShowMilestoneOverlay] = useState(true); // Для возможности закрыть оверлей
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  
  const t = translations[settings.language];

  const inviteLabel = settings.language === 'ru' ? 'Пригласить' : 'Invite';
  const inviteTitle = settings.language === 'ru' ? 'Приглашение' : 'Invite';
  const inviteCopy = settings.language === 'ru' ? 'Копировать код' : 'Copy code';
  const inviteShare = settings.language === 'ru' ? 'Поделиться' : 'Share';
  const inviteHint = settings.language === 'ru'
    ? 'Поделитесь кодом или ссылкой — партнёр сможет подключиться.'
    : 'Share the code or link — your partner can connect.';
  const inviteNoCode = settings.language === 'ru'
    ? 'Код ещё не создан. Откройте настройки, чтобы создать пару.'
    : 'No invite code yet. Open Settings to create a pair.';

  const inviteLink = useMemo(() => (settings.inviteCode ? getInviteLink(settings.inviteCode) : ''), [settings.inviteCode]);

  const handleCopyInvite = async () => {
    if (!settings.inviteCode) return;
    try {
      await navigator.clipboard.writeText(settings.inviteCode);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1600);
    } catch {
      // no-op
    }
  };

  const handleShareInvite = async () => {
    if (!settings.inviteCode) return;
    const link = inviteLink || settings.inviteCode;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Love App Invite',
          text: `${inviteTitle}: ${settings.inviteCode}\n${link}`,
          url: link || undefined,
        });
      } else {
        await navigator.clipboard.writeText(link);
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 1600);
      }
    } catch {
      // no-op
    }
  };

  useEffect(() => {
    if (settings.startDate) {
      try {
        const d = calculateDaysTogether(settings.startDate);
        // Проверяем на валидность результата (не NaN)
        if (isNaN(d) || !isFinite(d)) {
          console.error("Ошибка расчета дней: невалидная дата", settings.startDate);
          setDays(0);
        } else {
          setDays(d);
        }
      } catch (error) {
        console.error("Ошибка при обработке даты:", error);
        setDays(0);
      }
    } else {
      setDays(0);
    }
  }, [settings.startDate]);

  const nextMilestone = settings.startDate && !isNaN(days) && isFinite(days)
    ? getNextMilestone(days, settings.startDate, settings.customEvents) 
    : { day: 100, title: '...', description: '', type: 'small' } as Milestone;

  const daysUntil = !isNaN(nextMilestone.day) && !isNaN(days) && isFinite(nextMilestone.day) && isFinite(days)
    ? Math.max(0, getDaysUntil(nextMilestone.day, days))
    : 0;
  
  const previousMilestoneDay = days > 10 && !isNaN(days) && isFinite(days) ? days - (days % 10) : 0; 
  const totalRange = !isNaN(nextMilestone.day) && isFinite(nextMilestone.day) 
    ? Math.max(1, nextMilestone.day - previousMilestoneDay)
    : 1;
  const progressPercent = !isNaN(days) && isFinite(days)
    ? Math.min(100, Math.max(0, ((days - previousMilestoneDay) / totalRange) * 100))
    : 0;

  const isTodayBig = isBigMilestone(days);
  const todayCustomEvent = getTodayCustomEvent(settings.customEvents);

  const getEventStyle = (type?: string) => {
      switch(type) {
          case 'anniversary': return { bg: 'bg-rose-400', icon: <Heart className="w-20 h-20 text-white animate-pulse" /> };
          case 'vacation': return { bg: 'bg-sky-400', icon: <Plane className="w-20 h-20 text-white animate-bounce" /> };
          case 'holiday': return { bg: 'bg-emerald-400', icon: <Sparkles className="w-20 h-20 text-white animate-spin-slow" /> };
          default: return { bg: 'bg-brand-accent', icon: <Star className="w-20 h-20 text-white animate-[spin_10s_linear_infinite]" /> };
      }
  };

  if (!settings.startDate) return null;

  return (
    <div className="flex flex-col w-full max-w-[480px] mx-auto px-6 pt-12 pb-28 relative min-h-full">
      
      {/* OVERLAY: Показываем только если сегодня праздник И пользователь его еще не закрыл */}
      {(isTodayBig || todayCustomEvent) && showMilestoneOverlay && (
        <div className={`fixed inset-0 z-[100] flex flex-col items-center justify-center ${todayCustomEvent ? getEventStyle(todayCustomEvent.type).bg : 'bg-brand-accent'} text-white animate-reveal overflow-hidden`}>
            <button 
              onClick={() => setShowMilestoneOverlay(false)}
              className="absolute top-10 right-6 p-2 bg-white/10 rounded-full backdrop-blur-md"
            >
              <X size={24} />
            </button>
            
           <div className="absolute top-[-20%] left-[-20%] w-[140%] h-[140%] bg-[radial-gradient(circle,_rgba(255,255,255,0.3)_0%,_transparent_70%)] animate-pulse-slow"></div>
           
           <div className="relative z-10 flex flex-col items-center p-8 w-full max-w-[400px]">
               {todayCustomEvent ? getEventStyle(todayCustomEvent.type).icon : <Star className="w-20 h-20 text-white mx-auto mb-8 animate-[spin_10s_linear_infinite] fill-white/50" />}
               
               <h2 className="font-serif italic text-2xl sm:text-3xl mb-6 text-center">
                   {todayCustomEvent ? t.todayIs : t.bigDayTitle}
               </h2>
               
               {todayCustomEvent ? (
                   <div className="text-center">
                        <h1 className="font-sans text-5xl font-bold mb-2">{todayCustomEvent.title}</h1>
                        <div className="inline-block bg-white/20 px-4 py-1 rounded-full text-white font-mono text-sm mt-4 backdrop-blur-md">
                            {new Date(todayCustomEvent.date).getFullYear()}
                        </div>
                   </div>
               ) : (
                   <div className="relative">
                        <div className="font-sans text-[120px] leading-none font-bold tracking-tighter">
                            {days}
                        </div>
                        <div className="absolute -bottom-2 right-0 bg-white text-brand-accent px-3 py-1 rounded-full text-xs font-mono font-bold uppercase shadow-lg">
                            Days
                        </div>
                   </div>
               )}

               <button 
                onClick={() => setShowMilestoneOverlay(false)}
                className="mt-12 px-8 py-3 bg-white text-[#2d2a29] rounded-full font-mono text-xs uppercase tracking-widest font-bold shadow-xl active:scale-95 transition-transform"
               >
                 {settings.language === 'ru' ? 'Продолжить' : 'Continue'}
               </button>
           </div>
        </div>
      )}

      {/* Header */}
      <header className="flex justify-between items-center mb-10 sm:mb-16 reveal">
        <div className="flex flex-col">
          <div className="font-semibold tracking-[2px] uppercase text-[10px] text-brand-text/60">Love App</div>
          <div className="flex items-center gap-2 text-brand-text font-serif italic text-base leading-none mt-1 opacity-90">
             <span>{settings.isConnected ? 'Shared Space' : 'Personal Space'}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {settings.isConnected ? (
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase text-brand-text/70 bg-white/55 px-3 py-1.5 rounded-full border border-white/70">
              <div className="w-1.5 h-1.5 rounded-full shadow-sm bg-green-500 animate-pulse"></div>
              {t.statusTogether}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="hidden xs:flex items-center gap-2 font-mono text-[10px] uppercase text-brand-text/70 bg-white/55 px-3 py-1.5 rounded-full border border-white/70">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400/60 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-yellow-400"></span>
                </span>
                <span>{t.statusSolo}</span>
              </div>
            <button 
                type="button"
                onClick={() => setIsInviteOpen(true)}
                className="flex items-center gap-2 bg-brand-accent text-white px-4 py-2 rounded-full shadow-lg shadow-brand-accent/20 hover:brightness-105 active:scale-[0.98] transition-all focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
                title={settings.language === 'ru' ? 'Пригласить партнёра' : 'Invite partner'}
                aria-label={settings.language === 'ru' ? 'Пригласить партнёра' : 'Invite partner'}
              >
                <span className="font-mono text-[10px] uppercase tracking-widest">{inviteLabel}</span>
                <ChevronRight size={16} className="opacity-90" />
            </button>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="text-center mb-12 sm:mb-20 reveal delay-1">
        <div className="relative inline-block group">
            <span className="block text-[clamp(90px,25vw,150px)] font-bold leading-[0.8] tracking-[-0.05em] text-brand-text transition-transform duration-700 group-hover:scale-[1.02]">
                {days}
            </span>
            <span className="block font-mono text-base text-brand-text/80 mt-3 tracking-[0.22em] uppercase">
                {t.daysOfLove}
            </span>
        </div>
      </section>

      {/* Next Milestone Card */}
      <section className="mb-12 p-6 sm:p-8 bg-white/60 backdrop-blur-xl rounded-[32px] border border-white shadow-[0_8px_32px_rgba(0,0,0,0.04)] relative overflow-hidden reveal delay-2">
        <div className="flex justify-between items-start mb-4">
          <span className="text-[11px] uppercase tracking-widest text-brand-text/75 font-bold">
              {t.nextMilestone}
          </span>
          <div className="p-2 bg-brand-accent/10 rounded-full text-brand-accent">
            {nextMilestone.eventType === 'anniversary' ? <Heart size={16} /> : <Star size={16} />}
          </div>
        </div>

        <span className="block text-xl font-semibold text-brand-text mb-6">
            {nextMilestone.title}
        </span>
        
        {/* Progress Track */}
        <div className="h-2.5 w-full bg-black/15 rounded-full relative mb-4 overflow-hidden">
             <div 
                className="absolute left-0 top-0 h-full bg-gradient-to-r from-[#e59aa0] via-[#e8b4a2] to-[#f2c2b2] rounded-full transition-[width] duration-1000 ease-out shadow-[0_0_14px_rgba(232,180,162,0.55)]"
                style={{ width: `${progressPercent}%`}}
            />
        </div>
        
        <p className="font-mono text-[11px] text-brand-text/80 flex justify-between">
            <span>{daysUntil} {settings.language === 'ru' ? 'ДНЕЙ ОСТАЛОСЬ' : 'DAYS LEFT'}</span>
            <span>{Math.round(progressPercent)}%</span>
        </p>
      </section>

      {/* Invite Bottom Sheet */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-[200]">
          <button
            type="button"
            className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={() => setIsInviteOpen(false)}
            aria-label="Close"
          />
          <div className="absolute left-0 right-0 bottom-0 px-4 pb-6">
            <div className="mx-auto w-full max-w-[480px] rounded-[28px] bg-white/70 backdrop-blur-xl border border-white/70 shadow-2xl shadow-black/20 overflow-hidden">
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-serif italic text-xl text-brand-text">{inviteTitle}</div>
                    <div className="mt-1 text-sm text-brand-text/70">
                      {inviteHint}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsInviteOpen(false)}
                    className="p-2 rounded-full bg-white/60 border border-white/70 text-brand-text/60 hover:text-brand-text"
                    aria-label="Close invite"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-5">
                  {settings.inviteCode ? (
                    <div className="bg-white/70 border border-black/5 rounded-2xl p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-widest text-brand-text/60">
                          {settings.language === 'ru' ? 'Код' : 'Code'}
                        </div>
                        <div className="font-mono text-2xl tracking-[0.22em] text-brand-text mt-1">
                          {settings.inviteCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="shrink-0 w-11 h-11 rounded-2xl bg-brand-accent text-white flex items-center justify-center shadow-lg shadow-brand-accent/20 active:scale-[0.98] transition-transform"
                        title={inviteCopy}
                        aria-label={inviteCopy}
                      >
                        {copiedInvite ? <Check size={18} /> : <Copy size={18} />}
                      </button>
                    </div>
                  ) : (
                    <div className="bg-white/60 border border-black/5 rounded-2xl p-4 text-brand-text/70">
                      {inviteNoCode}
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleShareInvite}
                    disabled={!settings.inviteCode}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl py-3 bg-brand-text text-white disabled:opacity-40"
                  >
                    <Share2 size={18} />
                    <span className="font-medium">{inviteShare}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsInviteOpen(false);
                      onSettingsClick();
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl py-3 bg-white/60 border border-black/10 text-brand-text"
                  >
                    <span className="font-medium">{settings.language === 'ru' ? 'Настройки' : 'Settings'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;