import React, { useState, useEffect } from 'react';
import { translations } from '../utils/translations';
import { api } from '../services/api';
import { Phone, Mail, Loader2, ArrowRight } from 'lucide-react';

interface AuthProps {
  language: 'en' | 'ru';
  onAuthSuccess: (userId: string) => void | Promise<void>;
}

// Определение платформы
const detectPlatform = (): 'ios' | 'android' | 'web' => {
  const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
  
  if (/iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream) {
    return 'ios';
  }
  
  if (/android/i.test(userAgent)) {
    return 'android';
  }
  
  return 'web';
};

const Auth: React.FC<AuthProps> = ({ language, onAuthSuccess }) => {
  const [platform, setPlatform] = useState<'ios' | 'android' | 'web'>('web');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authMethod, setAuthMethod] = useState<'phone' | 'google' | 'apple' | null>(null);

  const t = translations[language];

  useEffect(() => {
    setPlatform(detectPlatform());
    
    // Проверяем, есть ли уже активная сессия
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const session = await api.getCurrentSession();
      if (session) {
        onAuthSuccess(session.userId);
      }
    } catch (e) {
      console.log('Нет активной сессии');
    }
  };

  const handlePhoneAuth = async () => {
    if (!phoneNumber) {
      setError(language === 'ru' ? 'Введите номер телефона' : 'Enter phone number');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await api.createPhoneSession(phoneNumber);
      setIsCodeSent(true);
    } catch (err: any) {
      setError(err.message || (language === 'ru' ? 'Ошибка отправки кода' : 'Failed to send code'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verificationCode) {
      setError(language === 'ru' ? 'Введите код подтверждения' : 'Enter verification code');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const session = await api.verifyPhoneCode(phoneNumber, verificationCode);
      onAuthSuccess(session.userId);
    } catch (err: any) {
      setError(err.message || (language === 'ru' ? 'Неверный код' : 'Invalid code'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      await api.createOAuthSession('google');
    } catch (err: any) {
      setError(err.message || (language === 'ru' ? 'Ошибка входа через Google' : 'Google sign-in failed'));
      setIsLoading(false);
    }
  };

  const handleAppleAuth = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      await api.createOAuthSession('apple');
    } catch (err: any) {
      setError(err.message || (language === 'ru' ? 'Ошибка входа через Apple' : 'Apple sign-in failed'));
      setIsLoading(false);
    }
  };

  // Обработка OAuth callback
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const secret = urlParams.get('secret');
    const userId = urlParams.get('userId');

    if (secret && userId) {
      api.createOAuthSessionCallback(secret, userId)
        .then((session) => {
          onAuthSuccess(session.userId);
        })
        .catch((err) => {
          setError(err.message || (language === 'ru' ? 'Ошибка завершения входа' : 'Sign-in completion failed'));
        });
    }
  }, []);

  if (authMethod === 'phone') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-pink-50 via-white to-peach-50 p-4">
        <div className="w-full max-w-md bg-white/80 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl border border-white">
          <h2 className="font-serif text-3xl text-brand-text mb-6 text-center">
            {language === 'ru' ? 'Вход по телефону' : 'Phone Sign In'}
          </h2>

          {!isCodeSent ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-2">
                  {language === 'ru' ? 'Номер телефона' : 'Phone Number'}
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="+1234567890"
                  className="w-full bg-white border border-black/5 rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-brand-accent font-mono"
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-600 text-sm">
                  {error}
                </div>
              )}

              <button
                onClick={handlePhoneAuth}
                disabled={isLoading || !phoneNumber}
                className="w-full bg-brand-accent text-white py-4 rounded-xl font-medium shadow-lg hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    <span>{language === 'ru' ? 'Отправка...' : 'Sending...'}</span>
                  </>
                ) : (
                  <>
                    <Phone size={20} />
                    <span>{language === 'ru' ? 'Отправить код' : 'Send Code'}</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setAuthMethod(null)}
                className="w-full text-brand-sub text-sm py-2 hover:text-brand-text transition-colors"
              >
                {language === 'ru' ? '← Назад' : '← Back'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-2">
                  {language === 'ru' ? 'Код подтверждения' : 'Verification Code'}
                </label>
                <input
                  type="text"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full bg-white border border-black/5 rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-brand-accent font-mono text-center text-2xl tracking-widest"
                  maxLength={6}
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-600 text-sm">
                  {error}
                </div>
              )}

              <button
                onClick={handleVerifyCode}
                disabled={isLoading || verificationCode.length !== 6}
                className="w-full bg-brand-accent text-white py-4 rounded-xl font-medium shadow-lg hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    <span>{language === 'ru' ? 'Проверка...' : 'Verifying...'}</span>
                  </>
                ) : (
                  <>
                    <ArrowRight size={20} />
                    <span>{language === 'ru' ? 'Подтвердить' : 'Verify'}</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  setIsCodeSent(false);
                  setVerificationCode('');
                }}
                className="w-full text-brand-sub text-sm py-2 hover:text-brand-text transition-colors"
              >
                {language === 'ru' ? '← Изменить номер' : '← Change Number'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-pink-50 via-white to-peach-50 p-4">
      <div className="w-full max-w-md bg-white/80 backdrop-blur-xl rounded-[32px] p-8 shadow-2xl border border-white">
        <h1 className="font-serif text-4xl text-brand-text mb-2 text-center">
          {language === 'ru' ? 'Добро пожаловать' : 'Welcome'}
        </h1>
        <p className="text-brand-sub text-center mb-8">
          {language === 'ru' ? 'Войдите, чтобы продолжить' : 'Sign in to continue'}
        </p>

        <div className="space-y-3">
          {/* Телефон - доступен везде */}
          <button
            onClick={() => setAuthMethod('phone')}
            className="w-full bg-white border-2 border-brand-accent text-brand-text py-4 rounded-xl font-medium shadow-sm hover:bg-brand-soft transition-all flex items-center justify-center gap-3"
          >
            <Phone size={20} />
            <span>{language === 'ru' ? 'Войти по телефону' : 'Sign in with Phone'}</span>
          </button>

          {/* Google - доступен везде */}
          <button
            onClick={handleGoogleAuth}
            disabled={isLoading}
            className="w-full bg-white border-2 border-gray-200 text-brand-text py-4 rounded-xl font-medium shadow-sm hover:bg-gray-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            {isLoading ? (
              <Loader2 size={20} className="animate-spin" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            <span>{language === 'ru' ? 'Войти через Google' : 'Sign in with Google'}</span>
          </button>

          {/* Apple - только на iOS и Web (Safari) */}
          {(platform === 'ios' || (platform === 'web' && /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent))) && (
            <button
              onClick={handleAppleAuth}
              disabled={isLoading}
              className="w-full bg-black text-white py-4 rounded-xl font-medium shadow-sm hover:bg-gray-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
            >
              {isLoading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
              )}
              <span>{language === 'ru' ? 'Войти через Apple' : 'Sign in with Apple'}</span>
            </button>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-600 text-sm mt-4">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Auth;

