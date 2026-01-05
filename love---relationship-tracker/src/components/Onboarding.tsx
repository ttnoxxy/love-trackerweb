import React, { useState, useEffect } from 'react';
import { Heart, Copy, Check, ArrowRight, Users, Sparkles, Share2 } from 'lucide-react';
import { translations } from '../utils/translations';
import { UserSettings } from '../types';
import { getInviteLink } from '../utils/inviteLink';

interface OnboardingProps {
  language: 'en' | 'ru';
  onComplete: (settings: Partial<UserSettings>) => void;
  onJoin: (code: string) => void; // Добавили пропс для реального подключения
  onRequestInviteCode: (date: string) => Promise<string>; // Запрос реального кода из бэкенда
  onCheckPartnerCode?: (code: string) => Promise<boolean>;
  initialInviteCode?: string; // Уже полученный код (если есть)
  initialStep?: 1 | 2 | 3;
  prefillPartnerCode?: string;
  prefillDate?: string;
  onDateSelected?: (date: string) => boolean; // true => App перехватил (например, показал Auth)
}

const Onboarding: React.FC<OnboardingProps> = ({ language, onComplete, onJoin, onRequestInviteCode, onCheckPartnerCode, initialInviteCode, initialStep = 1, prefillPartnerCode, prefillDate, onDateSelected }) => {
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [date, setDate] = useState(prefillDate || '');
  const [myCode, setMyCode] = useState(initialInviteCode || '');
  const [partnerCode, setPartnerCode] = useState((prefillPartnerCode || '').toUpperCase());
  const [copied, setCopied] = useState(false);
  const [isLoadingCode, setIsLoadingCode] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [isCheckingPartner, setIsCheckingPartner] = useState(false);
  const [partnerError, setPartnerError] = useState<string | null>(null);
  
  const t = translations[language]; 

  useEffect(() => {
    if (prefillDate && !date) setDate(prefillDate);
  }, [prefillDate]);

  const handleDateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    const intercepted = onDateSelected?.(date);
    if (intercepted) return;
    setStep(2);
  };

  const handleCopy = () => {
    if (!myCode) return;
    navigator.clipboard.writeText(myCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!myCode) return;
    setShareError(null);
    try {
      const link = getInviteLink(myCode);
      if (navigator.share) {
        await navigator.share({
          title: 'Love App Invite',
          text: `Join me in Love App with code: ${myCode}\n${link}`,
          url: link,
        });
      } else {
        await navigator.clipboard.writeText(link || myCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (e: any) {
      setShareError(e?.message || 'Cannot share right now');
    }
  };

  const handleConnect = () => {
    if (partnerCode.length < 4) return;
    setPartnerError(null);

    const run = async () => {
      if (!onCheckPartnerCode) {
        onJoin(partnerCode);
        return;
      }

      setIsCheckingPartner(true);
      try {
        const exists = await onCheckPartnerCode(partnerCode);
        if (!exists) {
          setPartnerError(language === 'ru' ? 'Код не найден' : 'Code not found');
          return;
        }
        // Код существует — дальше App сам решит, нужен ли Auth
        onJoin(partnerCode);
      } catch (e) {
        setPartnerError(language === 'ru' ? 'Не удалось проверить код. Попробуйте позже.' : 'Cannot verify code right now. Please try again.');
      } finally {
        setIsCheckingPartner(false);
      }
    };

    run();
  };

  const handleSkip = () => {
    setStep(3);
  };

  const handleFinish = () => {
    onComplete({
      startDate: date,
      coupleMode: 'SOLO',
      isConnected: false,
    });
  };

  // Загружаем реальный invite-код из бэкенда, когда пользователь перешёл на шаг 2
  useEffect(() => {
    if (step !== 2 || !date || myCode) return;
    let cancelled = false;
    const fetchCode = async () => {
      setIsLoadingCode(true);
      try {
        const code = await onRequestInviteCode(date);
        if (!cancelled) setMyCode(code);
      } catch (e) {
        console.error('Не удалось получить invite code', e);
      } finally {
        if (!cancelled) setIsLoadingCode(false);
      }
    };
    fetchCode();
    return () => { cancelled = true; };
  }, [step, date, myCode, onRequestInviteCode]);

  // --- STEP 1: DATE ---
  if (step === 1) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center relative overflow-hidden bg-bg animate-reveal">
        <div className="mb-8 p-6 bg-white/40 backdrop-blur-xl rounded-full shadow-xl shadow-brand-accent/10 relative z-10 border border-white/50">
          <Heart size={48} className="text-brand-accent fill-brand-accent animate-pulse" />
        </div>

        <h1 className="font-serif text-3xl text-brand-text mb-4 relative z-10">{t.step1Title}</h1>
        <p className="text-brand-text/60 mb-12 max-w-xs mx-auto relative z-10">{t.step1Desc}</p>

        <form onSubmit={handleDateSubmit} className="w-full max-w-xs space-y-6 relative z-10">
          <input
            type="date"
            required
            max={new Date().toISOString().split('T')[0]}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-white/60 backdrop-blur-md border border-white text-brand-text text-center text-lg rounded-2xl py-4 px-6 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 shadow-lg shadow-brand-accent/5 font-mono"
          />
          <button
            type="submit"
            disabled={!date}
            className="w-full bg-brand-accent hover:opacity-90 disabled:opacity-50 text-white font-medium py-4 px-6 rounded-2xl shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-2"
          >
            Next <ArrowRight size={18} />
          </button>
          
          <div className="flex items-center gap-4 py-2">
              <div className="h-[1px] bg-black/5 flex-1"></div>
              <span className="text-[10px] text-brand-sub font-mono uppercase">or</span>
              <div className="h-[1px] bg-black/5 flex-1"></div>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full text-brand-text/70 text-sm font-medium hover:text-brand-text transition-colors"
          >
            I already have a partner code
          </button>
        </form>
      </div>
    );
  }

  // --- STEP 2: INVITE ---
  if (step === 2) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center relative overflow-hidden bg-bg animate-reveal">
        <div className="mb-8 p-6 bg-white/40 backdrop-blur-xl rounded-full shadow-xl relative z-10 border border-white/50">
          <Users size={48} className="text-brand-accent" />
        </div>

        <h1 className="font-serif text-3xl text-brand-text mb-4 relative z-10">{t.step2Title}</h1>
        
        <div className="w-full max-w-xs relative z-10 space-y-8">
          <div className="bg-white/50 rounded-2xl p-4 border border-white/60">
            <p className="text-[10px] font-mono uppercase tracking-widest text-brand-sub mb-2">{t.yourCode}</p>
            <div className="flex items-center gap-2">
              <div onClick={handleCopy} className="flex-1 flex items-center justify-between bg-white rounded-xl p-3 cursor-pointer hover:bg-gray-50 transition-colors border border-black/5">
                <span className="font-mono text-xl font-bold text-brand-text tracking-widest">
                  {isLoadingCode ? '••••••' : (myCode || '— — —')}
                </span>
                {copied ? <Check size={18} className="text-green-500"/> : <Copy size={18} className="text-brand-sub"/>}
              </div>
              <button
                type="button"
                onClick={handleShare}
                disabled={!myCode}
                className="p-3 rounded-xl bg-white border border-black/5 text-brand-sub hover:text-brand-text disabled:opacity-40"
                title="Share code"
              >
                <Share2 size={18} />
              </button>
            </div>
            {shareError && <p className="text-xs text-red-500 mt-2 text-left">{shareError}</p>}
          </div>

          <div className="flex items-center gap-4">
            <div className="h-[1px] bg-black/5 flex-1"></div>
            <span className="text-xs text-brand-sub font-mono">PARTNER'S CODE</span>
            <div className="h-[1px] bg-black/5 flex-1"></div>
          </div>

          <input 
            type="text"
            placeholder={t.enterCode}
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value.toUpperCase())}
            maxLength={10}
            className="w-full bg-white/50 border border-white/60 text-brand-text text-center rounded-xl py-4 px-4 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 font-mono text-lg"
          />

          <div className="space-y-3 pt-2">
            <button
              onClick={handleConnect}
              disabled={partnerCode.length < 4 || isCheckingPartner}
              className="w-full bg-brand-text hover:opacity-90 disabled:opacity-50 text-white font-medium py-4 px-6 rounded-xl shadow-lg transition-all transform active:scale-95"
            >
              {isCheckingPartner ? (language === 'ru' ? 'Проверяю…' : 'Checking…') : 'Connect Now'}
            </button>
            {partnerError && (
              <p className="text-xs text-red-500 text-left">
                {partnerError}
              </p>
            )}
            <button
              onClick={handleSkip}
              className="w-full text-brand-sub text-sm hover:text-brand-text underline underline-offset-4"
            >
              Skip for now
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- STEP 3: FINISH ---
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center relative overflow-hidden bg-bg animate-reveal">
      <div className="mb-8 p-6 bg-brand-soft rounded-full shadow-xl relative z-10">
        <Sparkles size={48} className="text-brand-text animate-pulse" />
      </div>

      <h1 className="font-serif text-4xl text-brand-text mb-4 relative z-10">{t.step3Title}</h1>
      <p className="text-brand-text/60 mb-12 max-w-xs mx-auto relative z-10">{t.step3Desc}</p>

      <button
        onClick={handleFinish}
        className="w-full max-w-xs bg-brand-accent hover:opacity-90 text-white font-medium py-4 px-6 rounded-2xl shadow-xl transition-all transform active:scale-95 flex items-center justify-center gap-2 relative z-10"
      >
        {t.letsGo}
      </button>
    </div>
  );
};

export default Onboarding;