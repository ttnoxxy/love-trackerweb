import React, { useState, useEffect, useRef, useCallback } from 'react';
import { UserSettings, Memory, Tab, CustomEvent, EventType } from './types';
import Dashboard from './components/Dashboard';
import Timeline from './components/Timeline';
import StoryTimeline from './components/story/StoryTimeline';
import Onboarding from './components/Onboarding';
import Navigation from './components/Navigation';
import CalendarView from './components/Calendar';
import Auth from './components/Auth';
import { calculateDaysTogether, formatDate } from './utils/dateLogic';
import { translations } from './utils/translations';
import { LogOut, Download, Globe, Calendar, X, Shuffle, Link, Copy, Check, Camera, Heart, Plane, Sparkles, Loader2, Mic, Video, Share2 } from 'lucide-react';
import { api } from './services/api';
import { useSocket } from './hooks/useSocket';
import { useEncryption } from './hooks/useEncryption';
import { getInviteLink } from './utils/inviteLink';
import { decryptMemories } from './utils/memoryEncryption';
import { useToast } from './components/Toast';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { withRetry } from './utils/retry';


// Функция для определения языка браузера
const detectBrowserLanguage = (): 'en' | 'ru' => {
  const browserLang = navigator.language || (navigator as any).userLanguage || 'en';
  const langCode = browserLang.toLowerCase().split('-')[0]; // Получаем базовый код языка (ru из ru-RU)
  
  // Поддерживаемые языки: 'ru' и 'en' (по умолчанию)
  if (langCode === 'ru') {
    return 'ru';
  }
  return 'en'; // По умолчанию английский
};

const App: React.FC = () => {
  // 1. Аутентификация пользователя
  const [userUid, setUserUid] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [authProfile, setAuthProfile] = useState<{ email?: string | null; phone?: string | null; name?: string | null } | null>(null);
  const [pendingStartDate, setPendingStartDate] = useState<string | null>(null);
  const [pendingJoinCode, setPendingJoinCode] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  
  // 2. Инициализация состояний с автоматическим определением языка
  // Проверяем сохраненный язык или определяем по браузеру
  const getInitialLanguage = (): 'en' | 'ru' => {
    const savedLang = localStorage.getItem('app_language') as 'en' | 'ru' | null;
    if (savedLang === 'en' || savedLang === 'ru') {
      return savedLang;
    }
    return detectBrowserLanguage();
  };

  const getInitialSettings = (): UserSettings => {
    const savedDate = localStorage.getItem('start_date');
    const savedCode = localStorage.getItem('invite_code');
    return {
      startDate: savedDate,
      language: getInitialLanguage(),
      customEvents: [],
      coupleMode: savedDate ? 'SOLO' : 'SOLO',
      inviteCode: savedCode,
      isConnected: false,
    };
  };

  const [settings, setSettings] = useState<UserSettings>(getInitialSettings);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>(Tab.HOME);
  const [isLoaded, setIsLoaded] = useState(false); // Важно: начинаем с false
  const [booted, setBooted] = useState(false); // Anti-flicker: ждем первый tick
  const [copiedCode, setCopiedCode] = useState(false);
  
  // Состояния для модальных окон
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'CHOICE' | 'EVENT' | 'AUDIO' | 'VIDEO'>('CHOICE');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventType, setNewEventType] = useState<EventType>('custom');
  const [newEventIsRecurring, setNewEventIsRecurring] = useState(false);
  const [newEventReminders, setNewEventReminders] = useState<number[]>([]);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingAudioFile, setPendingAudioFile] = useState<File | null>(null);
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [isSelectingFile, setIsSelectingFile] = useState(false);
  const [pendingNote, setPendingNote] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isPrivateMemory, setIsPrivateMemory] = useState(false);
  
  // Состояния для удаления и экспорта
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteCodeSent, setDeleteCodeSent] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<{ code: string; startDate: string } | null>(null);
  const [inviteFromUrl, setInviteFromUrl] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const t = translations[settings.language || 'en'];
  const toast = useToast();
  // AUDIO RECORDING HELPERS
  const stopAudioTracks = () => {
    const stream = mediaRecorderRef.current?.stream;
    stream?.getTracks().forEach(t => t.stop());
  };

  const handleStartAudioRecording = async () => {
    if (isRecordingAudio) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        setPendingAudioFile(file);
        setIsAddModalOpen(false);
        stopAudioTracks();
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
    } catch (e) {
      console.error(e);
      toast.error(settings.language === 'ru' ? 'Нет доступа к микрофону' : 'Microphone access denied');
      setIsRecordingAudio(false);
      stopAudioTracks();
    }
  };

  const handleStopAudioRecording = () => {
    if (!isRecordingAudio || !mediaRecorderRef.current) return;
    mediaRecorderRef.current.stop();
    setIsRecordingAudio(false);
  };

  const isOnline = useOnlineStatus();
  const [isSyncing, setIsSyncing] = useState(false);
  
  // E2E шифрование
  const { encryptData, decryptData, isReady: encryptionReady } = useEncryption(settings.inviteCode);

  useEffect(() => {
    let cancelled = false;
    api.getCurrentSession()
      .then((session) => {
        if (cancelled) return;
        setUserUid(session?.userId || null);
        setAuthProfile(session ? { email: session.email, phone: session.phone, name: session.name } : null);
      })
      .finally(() => {
        if (!cancelled) setIsCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Анти-мигание: ждём хотя бы один рендер/эффект перед показом чего-либо
  useEffect(() => {
    setBooted(true);
  }, []);

  const isAnonymousUser = !!userUid && !authProfile?.email && !authProfile?.phone;

  // Если требовался логин для join — выполняем join сразу после успешной авторизации
  useEffect(() => {
    if (!userUid) return;
    if (!pendingJoinCode) return;
    const code = pendingJoinCode;
    setPendingJoinCode(null);
    setAuthRequired(false);
    handleJoinByCode(code);
  }, [userUid, pendingJoinCode]);

  const loadCachedJson = <T,>(key: string): T | null => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  };

  const refreshMemories = useCallback(async (uid: string | null) => {
    if (!uid) return;
    const cacheKey = `memories_cache_${uid}`;

    if (!isOnline) {
      const cached = loadCachedJson<Memory[]>(cacheKey);
      if (cached) setMemories(cached);
      return;
    }

    try {
      setIsSyncing(true);
      const freshMemories = await withRetry(() => api.getMemories(uid));
      const finalMemories = (decryptData && encryptionReady)
        ? await decryptMemories(freshMemories, decryptData)
        : freshMemories;
      setMemories(finalMemories);
      localStorage.setItem(cacheKey, JSON.stringify(finalMemories));
    } catch (err) {
      console.error("Ошибка загрузки воспоминаний:", err);
      const cached = loadCachedJson<Memory[]>(cacheKey);
      if (cached) {
        setMemories(cached);
        toast.info(settings.language === 'ru' ? 'Нет связи. Показан кэш.' : 'Offline. Showing cached data.');
      } else {
        toast.error(settings.language === 'ru' ? 'Не удалось загрузить воспоминания' : 'Failed to load memories');
      }
    } finally {
      setIsSyncing(false);
    }
  }, [decryptData, encryptionReady, isOnline, toast, settings.language]);

  // Перезагружаем/дешифруем воспоминания, когда появился ключ E2E
  useEffect(() => {
    if (!encryptionReady || !decryptData) return;
    let cancelled = false;
    const run = async () => {
      if (userUid) {
        await refreshMemories(userUid);
        return;
      }
      // Fallback: если нет uid, пробуем дешифровать локальный стейт
      const decrypted = await decryptMemories(memories, decryptData);
      if (!cancelled) setMemories(decrypted);
    };
    run();
    return () => { cancelled = true; };
  }, [encryptionReady, decryptData, userUid, refreshMemories, memories]);

  const handleRealtimeMessage = useCallback(async (message: any) => {
    console.log("Сигнал получен!", message);

    if (message.type !== 'updated') return;
    const payload = message.payload;

    // Проверяем тип коллекции (может быть в разных местах в зависимости от формата события)
    const collectionId = payload.$collectionId || payload.collectionId ||
      (message.events && message.events[0]?.includes('pairs') ? 'pairs' :
        message.events && message.events[0]?.includes('memories') ? 'memories' : null);

    // Обрабатываем обновления пар
    if (collectionId === 'pairs' || (!collectionId && payload.startDate)) {
      // ПРОВЕРКА: Если этот документ касается текущего пользователя
      if (payload.users && Array.isArray(payload.users) && payload.users.includes(userUid)) {
        // Если статус стал активным или вместе — обновляем данные
        if (payload.status === 'active' || payload.status === 'together') {
          if (payload.startDate) {
            localStorage.setItem('start_date', payload.startDate);

            // Обновляем стейт
            setSettings(prev => ({
              ...prev,
              startDate: payload.startDate,
              inviteCode: payload.inviteCode || prev.inviteCode,
              isConnected: true,
              coupleMode: 'TOGETHER'
            }));
          }
        }

        // Обновляем воспоминания при любом изменении пары
        await refreshMemories(userUid);
      }
    }

    // Обрабатываем обновления воспоминаний
    if (collectionId === 'memories' || (!collectionId && payload.content)) {
      await refreshMemories(userUid);
    }
  }, [refreshMemories, userUid]);

  // 3. ВОТ СЮДА ВСТАВЛЯЕМ ПРАВИЛЬНЫЙ ВЫЗОВ SOCKET (REALTIME)
  // Этот хук будет слушать обновления от Appwrite
  useSocket(userUid, handleRealtimeMessage);
  // 4. useEffect для первичной загрузки (исправленная версия)
  useEffect(() => {
    const initApp = async () => {
      try {
        if (!userUid) return;

        const pairCacheKey = `pair_cache_${userUid}`;
        if (!isOnline) {
          const cachedPair = loadCachedJson<any>(pairCacheKey);
          if (cachedPair?.start_date) {
            setSettings(prev => ({
              ...prev,
              startDate: cachedPair.start_date,
              inviteCode: cachedPair.invite_code || prev.inviteCode || null,
              isConnected: cachedPair.status === 'active' || cachedPair.status === 'together',
              coupleMode: (cachedPair.status === 'active' || cachedPair.status === 'together') ? 'TOGETHER' : 'SOLO'
            }));
          }
          await refreshMemories(userUid);
          return;
        }

        // Сначала пытаемся загрузить данные пары из API (для синхронизации)
        try {
            const pairData = await withRetry(() => api.getPairData(userUid));
            
            if (pairData && pairData.start_date) {
                localStorage.setItem(pairCacheKey, JSON.stringify(pairData));
                // Если пара найдена в API, используем данные из API (актуальные)
                localStorage.setItem('start_date', pairData.start_date);
                if (pairData.invite_code) {
                    localStorage.setItem('invite_code', pairData.invite_code);
                }
                
                setSettings(prev => ({
                    ...prev,
                    startDate: pairData.start_date,
                    inviteCode: pairData.invite_code || prev.inviteCode || null,
                    isConnected: pairData.status === 'active' || pairData.status === 'together',
                    coupleMode: (pairData.status === 'active' || pairData.status === 'together') ? 'TOGETHER' : 'SOLO'
                }));
            } else {
                // Если пары нет в API, проверяем localStorage (для одиночного режима)
                const savedDate = localStorage.getItem('start_date');
                const savedCode = localStorage.getItem('invite_code');

                if (savedDate) {
                    setSettings(prev => ({
                        ...prev,
                        startDate: savedDate,
                        inviteCode: savedCode || null,
                        isConnected: false
                    }));
                }
            }
        } catch (apiError) {
            console.error("Ошибка загрузки данных пары из API:", apiError);
            const cachedPair = loadCachedJson<any>(pairCacheKey);
            if (cachedPair?.start_date) {
              setSettings(prev => ({
                ...prev,
                startDate: cachedPair.start_date,
                inviteCode: cachedPair.invite_code || prev.inviteCode || null,
                isConnected: cachedPair.status === 'active' || cachedPair.status === 'together',
                coupleMode: (cachedPair.status === 'active' || cachedPair.status === 'together') ? 'TOGETHER' : 'SOLO'
              }));
            } else {
            // Fallback на localStorage при ошибке API
            const savedDate = localStorage.getItem('start_date');
            const savedCode = localStorage.getItem('invite_code');

            if (savedDate) {
                setSettings(prev => ({
                    ...prev,
                    startDate: savedDate,
                    inviteCode: savedCode || null,
                    isConnected: false
                }));
            }
            }
        }

        // Грузим воспоминания из облака
        await refreshMemories(userUid);
        
      } catch (e) {
        console.log("Данных пока нет или ошибка сети:", e);
      } finally {
        setIsLoaded(true); // ВАЖНО: Это убирает белый экран
      }
    };
    initApp();
  }, [userUid, refreshMemories, isOnline]);

  // Если пользователь открыл ссылку вида ?invite=CODE — заранее подставим код в онбординг
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const code = url.searchParams.get('invite');
      if (code) setInviteFromUrl(code.toUpperCase());
    } catch (e) {
      // ignore
    }
  }, []);

  // Добавь также функцию handleReset, чтобы не было ошибок
  const handleReset = () => {
    // При сбросе сохраняем текущий язык (не сбрасываем его)
    const currentLang = settings.language;
    // ВАЖНО: выходим из аккаунта (в т.ч. анонимного), чтобы после выбора даты предложить реальный вход
    api.logout().catch(() => {});

    setSettings({
      startDate: null,
      language: currentLang, // Сохраняем текущий язык при сбросе
      customEvents: [],
      coupleMode: 'SOLO',
      inviteCode: null,
      isConnected: false
    });
    setMemories([]);

    // очищаем локальные маркеры пространства
    localStorage.removeItem('start_date');
    localStorage.removeItem('invite_code');

    // сбрасываем auth-state
    setUserUid(null);
    setAuthProfile(null);
    setPendingInvite(null);
    setPendingStartDate(null);
    setPendingJoinCode(null);
    setAuthRequired(false);
    setIsLoaded(true);
  };

  // Экспорт всех данных
  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const exportData = await api.exportAllData(userUid);
      
      // Дешифруем данные перед экспортом
      if (decryptData && encryptionReady) {
        exportData.memories = await decryptMemories(exportData.memories, decryptData);
      }
      
      // Создаем JSON файл
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `love_memories_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
      
      alert(settings.language === 'ru' ? 'Данные успешно экспортированы!' : 'Data exported successfully!');
    } catch (err) {
      console.error("Ошибка экспорта:", err);
      alert(settings.language === 'ru' ? 'Ошибка экспорта данных' : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  // Запрос кода для удаления (2FA)
  const handleRequestDeleteCode = async () => {
    try {
      await api.requestDeletionCode(userUid);
      setDeleteCodeSent(true);
      alert(settings.language === 'ru' 
        ? 'Код подтверждения отправлен! Проверьте консоль (в разработке).' 
        : 'Confirmation code sent! Check console (in development).');
    } catch (err) {
      console.error("Ошибка запроса кода:", err);
      alert(settings.language === 'ru' ? 'Ошибка отправки кода' : 'Failed to send code');
    }
  };

  const requestInviteCode = async (selectedDate: string) => {
    if (!userUid || isAnonymousUser) {
      // Требуем реальную авторизацию перед созданием пары
      setPendingStartDate(selectedDate);
      setAuthRequired(true);
      throw new Error('AUTH_REQUIRED');
    }
    // Если уже есть полученный код для этой даты — возвращаем его
    if (pendingInvite && pendingInvite.startDate === selectedDate && pendingInvite.code) {
      return pendingInvite.code;
    }

    const dateToUse = selectedDate || new Date().toISOString();
    const result = await api.createPair(userUid, dateToUse);
    const inviteCode = result.invite_code;
    const startDate = result.start_date || dateToUse;

    setPendingInvite({ code: inviteCode, startDate });
    localStorage.setItem('invite_code', inviteCode);
    localStorage.setItem('start_date', startDate);
    return inviteCode;
  };

  const handleShareInviteCode = async () => {
    if (!settings.inviteCode) return;
    try {
      const link = getInviteLink(settings.inviteCode);
      if (navigator.share) {
        await navigator.share({
          title: 'Love App Invite',
          text: `Join me in Love App with code: ${settings.inviteCode}\n${link}`,
          url: link,
        });
      } else {
        await navigator.clipboard.writeText(link || settings.inviteCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
    } catch (e) {
      console.error('Share failed', e);
    }
  };

  // Удаление всех данных
  const handleDeleteAllData = async () => {
    if (!deleteCode) {
      alert(settings.language === 'ru' ? 'Введите код подтверждения' : 'Enter confirmation code');
      return;
    }
    
    setIsDeleting(true);
    try {
      await api.deleteAllData(userUid, deleteCode);
      
      // Очищаем локальное состояние
      handleReset();
      setShowDeleteModal(false);
      setDeleteCode('');
      setDeleteCodeSent(false);
      
      alert(settings.language === 'ru' 
        ? 'Все данные успешно удалены' 
        : 'All data deleted successfully');
    } catch (err: any) {
      console.error("Ошибка удаления:", err);
      alert(err.message || (settings.language === 'ru' ? 'Ошибка удаления данных' : 'Failed to delete data'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOnboardingComplete = async (newSettings: Partial<UserSettings>) => {
    try {
        const selectedDate = newSettings.startDate || new Date().toISOString();
        
        // Получаем реальный inviteCode от бэкенда
        const inviteCode = await requestInviteCode(selectedDate);

        // Сохраняем в браузер, чтобы приложение "узнало" тебя после обновления
        localStorage.setItem('start_date', pendingInvite?.startDate || selectedDate);
        localStorage.setItem('invite_code', inviteCode);

        // Обновляем состояние, чтобы экран Onboarding исчез
        setSettings(prev => ({ 
            ...prev, 
            ...newSettings, 
            startDate: pendingInvite?.startDate || selectedDate,
            inviteCode: inviteCode
        }));
        
        // Переключаем вкладку на главную
        setActiveTab(Tab.HOME);

    } catch (err) {
        console.error("Appwrite error:", err);
        alert("Ошибка Appwrite: проверь консоль");
    }
};

const handleJoinByCode = async (code: string) => {
  if (!userUid || isAnonymousUser) {
    setPendingJoinCode(code);
    setAuthRequired(true);
    return;
  }
  try {
    const result = await api.joinPair(userUid, code);
    
    // Валидация: проверяем что start_date действительно получен
    if (!result.start_date) {
        console.error("Ошибка: start_date не получен от сервера");
        alert("Ошибка синхронизации данных. Попробуйте снова.");
        return;
    }
    
    // Сразу фиксируем в браузере, чтобы Onboarding исчез навсегда
    localStorage.setItem('start_date', result.start_date);
    localStorage.setItem('invite_code', code);

    setSettings(prev => ({
      ...prev,
      startDate: result.start_date,
      isConnected: true,
      coupleMode: 'TOGETHER',
      inviteCode: code 
    }));

    // Загружаем воспоминания после присоединения
    await refreshMemories(userUid);
    
    alert("Успешное подключение!");

    // Если пришли по invite-link, убираем ?invite= из URL, чтобы не мешал дальше
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('invite')) {
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch (e) {
      // ignore
    }
  } catch (err) {
    console.error("Ошибка присоединения:", err);
    alert("Код неверный или пара уже заполнена");
  }
};

  const handleAddPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && settings.startDate) {
      // Сохраняем оригинальный файл для загрузки
      setPendingImageFile(file);
      
      // Показываем превью
      const reader = new FileReader();
      reader.onloadend = () => {
        setPendingImage(reader.result as string);
        setPendingNote('');
        setIsAddModalOpen(false); // Close choice modal
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveMemory = async () => {
  if (!pendingImageFile) {
    toast.error(settings.language === 'ru' ? 'Добавьте фото' : 'Add a photo');
    return;
  }
  if (pendingImageFile && settings.startDate) {
    setIsUploading(true);
    try {
      // Сначала загружаем фото в Storage (или используем base64 fallback)
      const imageUrl = await api.uploadImage(pendingImageFile);
      
      // Подготавливаем данные для шифрования
      let encryptedContent = imageUrl;
      let encryptedNote = pendingNote.trim();
      
      // Шифруем данные на клиенте (E2E)
      if (encryptionReady && encryptData) {
        const contentEncrypted = await encryptData(imageUrl);
        const noteEncrypted = pendingNote.trim() ? await encryptData(pendingNote.trim()) : null;
        
        if (contentEncrypted) {
          encryptedContent = JSON.stringify(contentEncrypted);
        }
        if (noteEncrypted) {
          encryptedNote = JSON.stringify(noteEncrypted);
        }
      }
      
      const memoryData = {
        type: 'photo',
        content: encryptedContent,
        note: encryptedNote || '',
        noteA: encryptedNote || '', // Новая структура
        authorA: userUid || undefined, // Автор A
        date: new Date().toISOString(),
        dayCount: calculateDaysTogether(settings.startDate)
      };

      // Вызываем addMemory из твоего api.ts
      await api.addMemory(userUid, memoryData);
      
      // Очищаем состояние
      setPendingImage(null);
      setPendingImageFile(null);
      setPendingNote('');
      setActiveTab(Tab.TIMELINE);
      
      // Сразу обновляем список
      await refreshMemories(userUid);
    } catch (err) {
      console.error("Ошибка сохранения памяти:", err);
      alert("Не удалось сохранить в облако. Проверьте консоль для деталей.");
    } finally {
      setIsUploading(false);
    }
  }
};

const handleJoinPair = async (inviteCode: string) => {
  try {
    const result = await api.joinPair(userUid, inviteCode);
    setSettings(prev => ({
      ...prev,
      startDate: result.start_date,
      isConnected: true,
      coupleMode: 'TOGETHER'
    }));
    alert("Вы успешно присоединились!");
  } catch (err) {
    alert("Неверный код или срок его действия истек");
  }
};

  const triggerCamera = () => {
    fileInputRef.current?.click();
  };

  const handleDeleteMemory = async (id: string) => {
      if (!id) {
          console.error('ID воспоминания не указан');
          return;
      }
      
      try {
          console.log('Удаление воспоминания:', id, 'userUid:', userUid);
          
          // Обновляем локальное состояние сразу для быстрого отклика UI
          setMemories(prev => {
              const beforeCount = prev.length;
              const filtered = prev.filter(m => m.id !== id);
              console.log('Локальное состояние обновлено. Было:', beforeCount, 'Стало:', filtered.length);
              return filtered;
          });
          
          // Удаляем через API
          await api.deleteMemory(userUid, id);
          console.log('Воспоминание удалено из БД');
          
          // Очищаем кэш, чтобы при следующей загрузке получить свежие данные
          const cacheKey = `memories_cache_${userUid}`;
          localStorage.removeItem(cacheKey);
          
          // Перезагружаем воспоминания из БД для синхронизации
          if (userUid) {
              await refreshMemories(userUid);
          }
      } catch (error: any) {
          console.error('Ошибка удаления воспоминания:', error);
          toast.error(settings.language === 'ru' ? 'Не удалось удалить воспоминание' : 'Failed to delete memory');
          
          // В случае ошибки перезагружаем данные, чтобы восстановить состояние
          if (userUid) {
              await refreshMemories(userUid);
          }
      }
  };

  const handleAddPartnerNote = async (memoryId: string, text: string) => {
    if (!userUid) return;
    try {
      // Шифруем заметку если нужно
      let encryptedNoteB = text;
      if (encryptionReady && encryptData) {
        const noteEncrypted = await encryptData(text);
        if (noteEncrypted) {
          encryptedNoteB = JSON.stringify(noteEncrypted);
        }
      }

      // Обновляем через API
      await api.updateMemory(userUid, memoryId, {
        noteB: encryptedNoteB,
        authorB: userUid
      });

      // Обновляем локальное состояние
      setMemories(prev => prev.map(m => 
        m.id === memoryId 
          ? { ...m, noteB: text, authorB: userUid } // Декриптованная версия для UI
          : m
      ));

      toast.info(settings.language === 'ru' ? 'Заметка добавлена' : 'Note added');
    } catch (error) {
      console.error("Ошибка добавления заметки партнера:", error);
      toast.error(settings.language === 'ru' ? 'Не удалось добавить заметку' : 'Failed to add note');
      throw error;
    }
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (newEventTitle && newEventDate) {
        const newEvent: CustomEvent = {
            id: Date.now().toString(),
            title: newEventTitle,
            date: newEventDate,
            type: newEventType,
            isRecurring: newEventIsRecurring,
            reminderDays: newEventReminders.length > 0 ? newEventReminders : undefined
        };
        setSettings(prev => ({
            ...prev,
            customEvents: [...prev.customEvents, newEvent]
        }));
        setNewEventTitle('');
        setNewEventDate('');
        setNewEventIsRecurring(false);
        setNewEventReminders([]);
        setIsAddModalOpen(false);
        setAddMode('CHOICE');
    }
  };

  const handleDeleteEvent = (id: string) => {
      setSettings(prev => ({
          ...prev,
          customEvents: prev.customEvents.filter(e => e.id !== id)
      }));
  };

  const handleCopyCode = () => {
      if(settings.inviteCode) {
          navigator.clipboard.writeText(settings.inviteCode);
          setCopiedCode(true);
          setTimeout(() => setCopiedCode(false), 2000);
      }
  };

  const setRandomPrompt = () => {
      const random = t.prompts[Math.floor(Math.random() * t.prompts.length)];
      setPendingNote(random);
  };

  const openAddModal = () => {
      setAddMode('CHOICE');
      setIsAddModalOpen(true);
  };

  if (!booted || isCheckingAuth || !isLoaded) return null; // ждем первый tick + гидрацию
  if (authRequired && !userUid) {
    return (
      <Auth
        language={settings.language}
        onAuthSuccess={async () => {
          const session = await api.getCurrentSession();
          setUserUid(session?.userId || null);
          setAuthProfile(session ? { email: session.email, phone: session.phone, name: session.name } : null);
          setAuthRequired(false);
        }}
      />
    );
  }
  // Онбординг должен показываться даже без userUid и до загрузки данных из облака
  if (!settings.startDate) {
  return (
    <Onboarding 
      language={settings.language}
      onComplete={handleOnboardingComplete} 
      onJoin={handleJoinByCode} // Добавляем передачу функции
      onRequestInviteCode={requestInviteCode}
      onCheckPartnerCode={async (code) => {
        const res = await api.checkInviteCode(code);
        return !!res?.exists;
      }}
      initialInviteCode={pendingInvite?.code}
      initialStep={pendingStartDate && userUid ? 2 : (inviteFromUrl ? 2 : 1)}
      prefillPartnerCode={inviteFromUrl || undefined}
      prefillDate={pendingStartDate || undefined}
      onDateSelected={(date) => {
        if (!userUid || isAnonymousUser) {
          setPendingStartDate(date);
          setAuthRequired(true);
          return true;
        }
        return false;
      }}
    />
  );
}

  // После выбора даты требуем реальную авторизацию (и не даём продолжать с анонимной сессией)
  if (!userUid || isAnonymousUser) {
    return (
      <Auth
        language={settings.language}
        onAuthSuccess={async () => {
          const session = await api.getCurrentSession();
          setUserUid(session?.userId || null);
          setAuthProfile(session ? { email: session.email, phone: session.phone, name: session.name } : null);
        }}
      />
    );
  }

  if (!isLoaded) return null;

  const renderContent = () => {
    switch (activeTab) {
      case Tab.HOME:
        return (
            <Dashboard 
                settings={settings} 
                userUid={userUid}
                onSettingsClick={() => setActiveTab(Tab.SETTINGS)} 
            />
        );
      case Tab.TIMELINE:
        return (
            <StoryTimeline 
                memories={memories} 
                language={settings.language}
                userUid={userUid}
                isConnected={settings.isConnected}
                onAddClick={openAddModal} 
                onAddPartnerNote={handleAddPartnerNote}
                onInviteClick={() => setActiveTab(Tab.SETTINGS)}
                onDeleteMemory={handleDeleteMemory}
            />
        );
      case Tab.CALENDAR:
        return (
            <CalendarView 
                settings={settings}
                onEventClick={(event) => {
                    // Можно открыть детали события или создать воспоминание
                    console.log('Event clicked:', event);
                }}
            />
        );
      case Tab.SETTINGS:
        return (
          <div className="p-8 pt-16 flex flex-col items-center w-full max-w-[480px] mx-auto reveal">
            <h2 className="font-sans font-semibold text-2xl sm:text-3xl text-brand-text mb-8">{t.settings}</h2>
            
            <div className="w-full bg-white/40 backdrop-blur-xl rounded-[32px] p-6 border border-white space-y-8">
                
                {/* Connection Status */}
                <div className="border-b border-black/5 pb-6">
                    <div className="flex items-center gap-2 text-brand-text font-medium mb-4">
                        <Link size={18} />
                        <span>{t.connection}</span>
                    </div>
                    {settings.isConnected ? (
                        <div className="bg-white/60 rounded-xl p-4 flex items-center justify-between">
                             <div className="flex items-center gap-3">
                                 <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                 <span className="font-medium text-sm text-brand-text">{t.statusTogether}</span>
                             </div>
                             <span className="text-xs font-mono text-brand-sub uppercase">{settings.inviteCode || '—'}</span>
                        </div>
                    ) : (
                         <div className="bg-white/60 rounded-xl p-4">
                             <div className="flex items-center gap-3 mb-2">
                                 <div className="relative flex h-2 w-2">
                                   <div className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400/60 opacity-75"></div>
                                   <div className="relative inline-flex rounded-full h-2 w-2 bg-yellow-400"></div>
                                 </div>
                                 <span className="font-medium text-sm text-brand-text">{t.waitingForPartner}</span>
                             </div>
                             <p className="text-xs text-brand-sub mb-3">{t.step2Desc}</p>
                             {settings.inviteCode ? (
                                <div className="flex items-center gap-2">
                                    <div onClick={handleCopyCode} className="flex-1 flex items-center justify-between bg-white rounded-lg p-2 px-3 cursor-pointer hover:bg-gray-50 border border-brand-sub/10">
                                       <span className="font-mono text-sm tracking-widest text-brand-text">{settings.inviteCode}</span>
                                       {copiedCode ? <Check size={14} className="text-green-500"/> : <Copy size={14} className="text-brand-sub"/>}
                                    </div>
                                    <button 
                                        onClick={handleShareInviteCode} 
                                        className="p-2 rounded-lg bg-white border border-brand-sub/10 text-brand-sub hover:text-brand-text"
                                        title={settings.language === 'ru' ? 'Поделиться кодом' : 'Share code'}
                                    >
                                        <Share2 size={14} />
                                    </button>
                                </div>
                             ) : (
                                 <div className="bg-white rounded-lg p-2 px-3 border border-brand-sub/10">
                                    <span className="text-xs text-brand-sub">{settings.language === 'ru' ? 'Создайте пару, чтобы получить код' : 'Create a pair to get code'}</span>
                                 </div>
                             )}
                        </div>
                    )}
                </div>

                {/* Language Selector */}
                <div className="flex items-center justify-between border-b border-black/5 pb-4">
                    <div className="flex items-center gap-2 text-brand-text font-medium">
                        <Globe size={18} />
                        <span>{t.language}</span>
                    </div>
                    <div className="flex bg-white/50 rounded-full p-1 border border-white">
                        <button 
                            onClick={() => {
                                localStorage.setItem('app_language', 'en');
                                setSettings({...settings, language: 'en'});
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-mono transition-colors ${settings.language === 'en' ? 'bg-brand-text text-white' : 'text-brand-sub'}`}
                        >
                            EN
                        </button>
                        <button 
                            onClick={() => {
                                localStorage.setItem('app_language', 'ru');
                                setSettings({...settings, language: 'ru'});
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-mono transition-colors ${settings.language === 'ru' ? 'bg-brand-text text-white' : 'text-brand-sub'}`}
                        >
                            RU
                        </button>
                    </div>
                </div>

                {/* Custom Events List (Deletion Only) */}
                <div className="border-b border-black/5 pb-4">
                    <div className="flex items-center gap-2 mb-4">
                        <Calendar size={18} />
                        <span className="text-brand-text font-medium">{t.specialDates}</span>
                    </div>

                    <div className="space-y-3 mb-4">
                        {settings.customEvents.length === 0 && <p className="text-xs text-brand-sub italic">{t.addEventDesc}</p>}
                        {settings.customEvents.map(event => (
                            <div key={event.id} className="flex items-center justify-between bg-white/50 p-3 rounded-xl text-sm">
                                <div>
                                    <div className="font-medium text-brand-text flex items-center gap-2">
                                        {event.type === 'anniversary' && '💍'}
                                        {event.type === 'vacation' && '✈️'}
                                        {event.type === 'holiday' && '🎄'}
                                        {event.title}
                                    </div>
                                    <div className="text-xs text-brand-sub font-mono pt-1">{new Date(event.date).toLocaleDateString()}</div>
                                </div>
                                <button onClick={() => handleDeleteEvent(event.id)} className="text-brand-sub hover:text-red-500 p-1">
                                    <X size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Actions */}
                <div className="space-y-3 pt-4">
                    <button 
                        onClick={handleExportData}
                        disabled={isExporting}
                        className="w-full flex items-center justify-center gap-2 text-brand-text bg-white/50 py-3 rounded-xl hover:bg-white transition-colors text-sm font-medium disabled:opacity-50"
                    >
                        {isExporting ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>{settings.language === 'ru' ? 'Экспорт...' : 'Exporting...'}</span>
                            </>
                        ) : (
                            <>
                                <Download size={16} />
                                {t.exportBackup}
                            </>
                        )}
                    </button>

                    <div className="pt-6 border-t border-black/5 space-y-3">
                        <button 
                            onClick={handleReset}
                            className="w-full flex items-center justify-center gap-2 text-orange-600 bg-orange-50/30 py-3 rounded-xl hover:bg-orange-50/60 transition-colors text-sm font-medium border border-orange-100"
                        >
                            <LogOut size={16} />
                            {t.leaveSpace}
                        </button>
                        
                        <button 
                            onClick={() => setShowDeleteModal(true)}
                            className="w-full flex items-center justify-center gap-2 text-red-600 bg-red-50/30 py-3 rounded-xl hover:bg-red-50/60 transition-colors text-sm font-medium border border-red-100"
                        >
                            <X size={16} />
                            {settings.language === 'ru' ? 'Удалить все данные' : 'Delete All Data'}
                        </button>
                    </div>
                </div>
            </div>
          </div>
        );
      default:
        return <Dashboard settings={settings} userUid={userUid} onSettingsClick={() => setActiveTab(Tab.SETTINGS)} />;
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] relative overflow-hidden">
      
      {/* NEW ADD MODAL */}
      {isAddModalOpen && (
          <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/25 backdrop-blur-md animate-reveal">
               <div className="relative bg-white/80 backdrop-blur-2xl w-full rounded-t-[36px] p-6 pb-12 shadow-[0_24px_80px_rgba(0,0,0,0.28)] border border-white/30">
                   <div className="absolute top-2 left-0 right-0 flex justify-center">
                     <div className="h-1.5 w-12 rounded-full bg-white/70 shadow-[0_2px_8px_rgba(0,0,0,0.08)]" />
                   </div>
                   <div className="absolute inset-x-0 top-0 h-px bg-white/40" />
                   <button onClick={() => setIsAddModalOpen(false)} className="absolute top-5 right-5 p-2 text-brand-text/50 hover:text-brand-text">
                       <X size={24} />
                   </button>

                   <h3 className="font-serif text-2xl text-brand-text mb-8 mt-2">{t.addToLove}</h3>

                   {addMode === 'CHOICE' ? (
                       <div className="grid grid-cols-2 gap-4">
                           <button 
                               onClick={triggerCamera}
                               className="bg-white/80 backdrop-blur-xl p-6 rounded-[24px] border border-white/60 shadow-[0_12px_28px_rgba(233,180,182,0.22)] hover:scale-[1.02] transition-transform text-center group"
                           >
                               <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform"
                                    style={{ background: 'radial-gradient(circle at 30% 30%, rgba(232,180,162,0.6), rgba(232,180,162,0.05))' }}>
                                   <Camera size={20} className="text-brand-text" />
                               </div>
                               <div className="font-semibold text-brand-text mb-1">{t.addPhotoOption}</div>
                               <div className="text-[12px] text-brand-text/70 leading-tight">{t.addPhotoDesc}</div>
                           </button>

                           <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[24px] border border-white/60 shadow-[0_12px_28px_rgba(170,140,255,0.18)] text-center space-y-3">
                               <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-105 transition-transform"
                                    style={{ background: 'radial-gradient(circle at 30% 30%, rgba(156,123,255,0.35), rgba(156,123,255,0.06))' }}>
                                   <Mic size={20} className="text-purple-900" />
                               </div>
                               <div>
                                   <div className="font-semibold text-brand-text mb-1">{settings.language === 'ru' ? 'Аудио' : 'Audio'}</div>
                                   <div className="text-[12px] text-brand-text/70 leading-tight">{settings.language === 'ru' ? 'Голосовое сообщение' : 'Voice message'}</div>
                               </div>
                               <div className="flex items-center justify-center gap-3">
                                   <button
                                     disabled={isSelectingFile}
                                     onClick={() => {
                                         setIsSelectingFile(true);
                                         const input = document.createElement('input');
                                         input.type = 'file';
                                         input.accept = 'audio/*';
                                         input.onchange = (e: any) => {
                                             const file = e.target.files?.[0];
                                             if (file) {
                                                 setPendingAudioFile(file);
                                                 setIsAddModalOpen(false);
                                             }
                                             setIsSelectingFile(false);
                                         };
                                         input.click();
                                     }}
                                     className="w-12 h-12 rounded-full bg-white text-brand-text border border-white/70 shadow-sm hover:shadow group-hover:scale-105 transition-all text-sm font-medium disabled:opacity-50"
                                   >
                                     {settings.language === 'ru' ? 'Файл' : 'File'}
                                   </button>
                                   <button
                                     onMouseDown={handleStartAudioRecording}
                                     onMouseUp={handleStopAudioRecording}
                                     onMouseLeave={handleStopAudioRecording}
                                     className={`w-12 h-12 rounded-full border-2 ${isRecordingAudio ? 'border-red-500 bg-red-100' : 'border-purple-300 bg-white'} shadow-sm flex items-center justify-center transition-all active:scale-95`}
                                     title={settings.language === 'ru' ? 'Удерживайте для записи' : 'Hold to record'}
                                   >
                                     <Mic size={18} className={isRecordingAudio ? 'text-red-600' : 'text-purple-700'} />
                                   </button>
                               </div>
                               {isRecordingAudio && (
                                 <div className="text-[11px] text-red-600 font-mono uppercase tracking-widest">
                                   {settings.language === 'ru' ? 'Идёт запись...' : 'Recording...'}
                                 </div>
                               )}
                           </div>

                           <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[24px] border border-white/60 shadow-[0_12px_28px_rgba(244,150,150,0.18)] text-center space-y-3">
                               <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-105 transition-transform"
                                    style={{ background: 'radial-gradient(circle at 30% 30%, rgba(240,120,120,0.35), rgba(240,120,120,0.06))' }}>
                                   <Video size={20} className="text-red-900" />
                               </div>
                               <div>
                                   <div className="font-semibold text-brand-text mb-1">{settings.language === 'ru' ? 'Видео' : 'Video'}</div>
                                   <div className="text-[12px] text-brand-text/70 leading-tight">{settings.language === 'ru' ? 'Видео-воспоминание' : 'Video memory'}</div>
                               </div>
                               <div className="flex items-center justify-center gap-3">
                                   <button
                                     disabled={isSelectingFile}
                                     onClick={() => {
                                         setIsSelectingFile(true);
                                         const input = document.createElement('input');
                                         input.type = 'file';
                                         input.accept = 'video/*';
                                         input.capture = 'environment';
                                         input.onchange = (e: any) => {
                                             const file = e.target.files?.[0];
                                             if (file) {
                                                 setPendingVideoFile(file);
                                                 setIsAddModalOpen(false);
                                             }
                                             setIsSelectingFile(false);
                                         };
                                         input.click();
                                     }}
                                     className="w-12 h-12 rounded-full bg-white text-brand-text border border-white/70 shadow-sm hover:shadow group-hover:scale-105 transition-all text-sm font-medium disabled:opacity-50"
                                   >
                                     {settings.language === 'ru' ? 'Файл' : 'File'}
                                   </button>
                                   <button
                                     onClick={() => {
                                       const input = document.createElement('input');
                                       input.type = 'file';
                                       input.accept = 'video/*';
                                       input.capture = 'environment';
                                       input.onchange = (e: any) => {
                                           const file = e.target.files?.[0];
                                           if (file) {
                                               setPendingVideoFile(file);
                                               setIsAddModalOpen(false);
                                           }
                                       };
                                       input.click();
                                     }}
                                     className="w-12 h-12 rounded-full bg-red-100 text-red-700 border-2 border-red-200 shadow-[0_0_0_6px_rgba(244,150,150,0.2)] flex items-center justify-center transition-all active:scale-95"
                                     title={settings.language === 'ru' ? 'Снять видео' : 'Record video'}
                                   >
                                     <Video size={18} />
                                   </button>
                               </div>
                           </div>

                           <button 
                               onClick={() => setAddMode('EVENT')}
                               className="bg-white/80 backdrop-blur-xl p-6 rounded-[24px] border border-white/60 shadow-[0_12px_28px_rgba(120,160,255,0.18)] hover:scale-[1.02] transition-transform text-center group"
                           >
                               <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform"
                                    style={{ background: 'radial-gradient(circle at 30% 30%, rgba(110,150,255,0.35), rgba(110,150,255,0.06))' }}>
                                   <Calendar size={20} className="text-blue-900" />
                               </div>
                               <div className="font-semibold text-brand-text mb-1">{t.addEventOption}</div>
                               <div className="text-[12px] text-brand-text/70 leading-tight">{t.addEventDesc}</div>
                           </button>
                       </div>
                   ) : (
                       <form onSubmit={handleSaveEvent} className="space-y-6">
                           <div>
                               <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-2">{t.eventName}</label>
                               <input 
                                   type="text"
                                   required
                                   value={newEventTitle}
                                   onChange={e => setNewEventTitle(e.target.value)}
                                   className="w-full bg-white border border-black/5 rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-brand-accent"
                               />
                           </div>
                           <div>
                               <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-2">{t.eventDate}</label>
                               <input 
                                   type="date"
                                   required
                                   value={newEventDate}
                                   onChange={e => setNewEventDate(e.target.value)}
                                   className="w-full bg-white border border-black/5 rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-brand-accent font-mono"
                               />
                           </div>
                           <div>
                               <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-3">{t.eventType}</label>
                               <div className="flex flex-wrap gap-2">
                                   {[
                                       {id: 'anniversary', label: t.typeAnniversary, icon: <Heart size={14}/>},
                                       {id: 'vacation', label: t.typeVacation, icon: <Plane size={14}/>},
                                       {id: 'holiday', label: t.typeHoliday, icon: <Sparkles size={14}/>},
                                       {id: 'custom', label: t.typeCustom, icon: <Calendar size={14}/>}
                                   ].map(type => (
                                       <button
                                           type="button"
                                           key={type.id}
                                           onClick={() => setNewEventType(type.id as EventType)}
                                           className={`px-4 py-2 rounded-full text-xs font-medium flex items-center gap-2 border transition-colors ${newEventType === type.id ? 'bg-brand-text text-white border-brand-text' : 'bg-white text-brand-sub border-black/10'}`}
                                       >
                                           {type.icon}
                                           {type.label}
                                       </button>
                                   ))}
                               </div>
                           </div>
                           
                           {/* Повторяющееся событие */}
                           <div className="flex items-center gap-3">
                               <input
                                   type="checkbox"
                                   id="recurring"
                                   checked={newEventIsRecurring}
                                   onChange={(e) => setNewEventIsRecurring(e.target.checked)}
                                   className="w-4 h-4 rounded border-brand-sub"
                               />
                               <label htmlFor="recurring" className="text-sm text-brand-text">
                                   {settings.language === 'ru' ? 'Повторяющееся событие (годовщина)' : 'Recurring event (anniversary)'}
                               </label>
                           </div>
                           
                           {/* Напоминания */}
                           <div>
                               <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-2">
                                   {settings.language === 'ru' ? 'Напоминания (дни до события)' : 'Reminders (days before)'}
                               </label>
                               <div className="flex flex-wrap gap-2">
                                   {[7, 3, 1].map(days => (
                                       <button
                                           type="button"
                                           key={days}
                                           onClick={() => {
                                               if (newEventReminders.includes(days)) {
                                                   setNewEventReminders(newEventReminders.filter(d => d !== days));
                                               } else {
                                                   setNewEventReminders([...newEventReminders, days]);
                                               }
                                           }}
                                           className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                                               newEventReminders.includes(days) 
                                                   ? 'bg-brand-accent text-white border-brand-accent' 
                                                   : 'bg-white text-brand-sub border-black/10'
                                           }`}
                                       >
                                           {days} {settings.language === 'ru' ? 'дн.' : 'days'}
                                       </button>
                                   ))}
                               </div>
                           </div>
                           
                           <button 
                               type="submit"
                               className="w-full bg-brand-accent text-white py-4 rounded-xl font-medium shadow-lg hover:brightness-105 active:scale-[0.98] transition-all"
                           >
                               {t.saveEvent}
                           </button>
                       </form>
                   )}
               </div>
          </div>
      )}

      {/* MEMORY MODAL */}
      {pendingImage && (
          <div className="fixed inset-0 z-[70] flex flex-col bg-bg animate-reveal">
              <div className="px-6 py-6 pt-12 flex justify-between items-center">
                  <button onClick={() => {
                    setPendingImage(null);
                    setPendingImageFile(null);
                  }} className="p-2 -ml-2 text-brand-text">
                      <X size={24} />
                  </button>
                  <span className="font-sans text-lg font-medium">{t.saveMoment}</span>
                  <div className="w-8"></div>
              </div>
              <div className="flex-1 overflow-y-auto px-6 pb-24 max-w-[480px] mx-auto w-full">
                  <div className="w-full aspect-[4/5] bg-gray-200 rounded-[4px] overflow-hidden shadow-sm mb-8 relative">
                      <img src={pendingImage} alt="Preview" className="w-full h-full object-cover photo-filter" />
                  </div>
                  <div className="mb-2">
                      <label className="block text-[10px] font-mono uppercase tracking-widest text-brand-sub mb-3 ml-1">{t.whatYouFeel}</label>
                      <textarea
                        value={pendingNote}
                        onChange={(e) => setPendingNote(e.target.value)}
                        maxLength={140}
                        placeholder={t.writeCaption}
                        className="w-full bg-white/50 border border-brand-text/10 rounded-xl p-4 text-brand-text font-serif text-lg focus:outline-none focus:ring-1 focus:ring-brand-text/30 resize-none h-32"
                      />
                  </div>
              </div>
              <div className="absolute bottom-0 left-0 w-full p-6 bg-gradient-to-t from-bg via-bg to-transparent">
                  <button 
                    onClick={handleSaveMemory}
                    disabled={isUploading}
                    className="w-full max-w-[432px] mx-auto bg-[#2d2a29] text-white py-4 rounded-[100px] font-sans text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                      {isUploading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>{settings.language === 'ru' ? 'Загрузка...' : 'Uploading...'}</span>
                        </>
                      ) : (
                        t.saveMoment
                      )}
                  </button>
              </div>
          </div>
      )}

      {/* Модальное окно удаления с 2FA */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-reveal p-4">
          <div className="bg-bg w-full max-w-md rounded-[32px] p-6 shadow-2xl border border-white/50">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-serif text-2xl text-brand-text">
                {settings.language === 'ru' ? 'Удалить все данные' : 'Delete All Data'}
              </h3>
              <button 
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteCode('');
                  setDeleteCodeSent(false);
                }}
                className="p-2 text-brand-text/50 hover:text-brand-text"
              >
                <X size={24} />
              </button>
            </div>
            
            <p className="text-brand-sub mb-6 text-sm">
              {settings.language === 'ru' 
                ? 'Это действие необратимо. Все ваши воспоминания, фотографии и данные будут удалены навсегда.'
                : 'This action is irreversible. All your memories, photos, and data will be permanently deleted.'}
            </p>
            
            {!deleteCodeSent ? (
              <button
                onClick={handleRequestDeleteCode}
                className="w-full bg-brand-accent text-white py-3 rounded-xl font-medium mb-4"
              >
                {settings.language === 'ru' ? 'Отправить код подтверждения' : 'Send Confirmation Code'}
              </button>
            ) : (
              <>
                <div className="mb-4">
                  <label className="block text-xs font-mono uppercase tracking-widest text-brand-sub mb-2">
                    {settings.language === 'ru' ? 'Код подтверждения' : 'Confirmation Code'}
                  </label>
                  <input
                    type="text"
                    value={deleteCode}
                    onChange={(e) => setDeleteCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full bg-white border border-black/5 rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-brand-accent font-mono text-center text-lg tracking-widest"
                    maxLength={6}
                  />
                  <p className="text-xs text-brand-sub mt-2 text-center">
                    {settings.language === 'ru' 
                      ? 'Проверьте консоль браузера (в режиме разработки)' 
                      : 'Check browser console (in development mode)'}
                  </p>
                </div>
                
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDeleteCode('');
                      setDeleteCodeSent(false);
                    }}
                    className="flex-1 bg-white/50 text-brand-text py-3 rounded-xl font-medium"
                  >
                    {settings.language === 'ru' ? 'Отмена' : 'Cancel'}
                  </button>
                  <button
                    onClick={handleDeleteAllData}
                    disabled={!deleteCode || deleteCode.length !== 6 || isDeleting}
                    className="flex-1 bg-red-500 text-white py-3 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>{settings.language === 'ru' ? 'Удаление...' : 'Deleting...'}</span>
                      </>
                    ) : (
                      settings.language === 'ru' ? 'Удалить всё' : 'Delete All'
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <main className="flex-1 w-full overflow-hidden overflow-y-auto no-scrollbar">
        {renderContent()}
      </main>
      
      <input 
        type="file" 
        accept="image/*" 
        ref={fileInputRef}
        onChange={handleAddPhotoChange}
        className="hidden" 
      />
      
      <Navigation 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        onCameraClick={openAddModal} 
        language={settings.language}
      />
    </div>
  );
};

export default App;