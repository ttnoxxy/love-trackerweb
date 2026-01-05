import { Language } from '../types';

type Translations = {
  [key in Language]: {
    togetherSince: string;
    daysTogether: string;
    nextMilestone: string;
    inDays: (days: number) => string;
    ourStory: string;
    settings: string;
    startDate: string;
    memories: string;
    exportBackup: string;
    resetApp: string;
    startCounting: string;
    whenBegan: string;
    selectDate: string;
    daysOfLove: string;
    dailyInsp: string;
    genNote: string;
    writing: string;
    tapToGen: string;
    addMemory: string;
    language: string;
    captureToday: string;
    specialDates: string;
    addEvent: string;
    eventName: string;
    eventDate: string;
    delete: string;
    bigDayTitle: string;
    congrats: string;
    chronology: string;
    whatYouFeel: string;
    saveMoment: string;
    cancel: string;
    writeCaption: string;
    prompts: string[];
    navChronology: string;
    navHome: string;
    navBack: string;
    // Onboarding & Connection
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    yourCode: string;
    enterCode: string;
    connectBtn: string;
    skipBtn: string;
    copyBtn: string;
    copied: string;
    step3Title: string;
    step3Desc: string;
    letsGo: string;
    statusSolo: string;
    statusTogether: string;
    connection: string;
    partner: string;
    disconnectTitle: string;
    disconnectDesc: string;
    leaveSpace: string;
    waitingForPartner: string;
    // New Add Flow & Event Types
    addToLove: string;
    addPhotoOption: string;
    addPhotoDesc: string;
    addEventOption: string;
    addEventDesc: string;
    eventType: string;
    typeAnniversary: string;
    typeVacation: string;
    typeHoliday: string;
    typeCustom: string;
    saveEvent: string;
    todayIs: string;
  }
};

export const translations: Translations = {
  en: {
    togetherSince: "Together Since",
    daysTogether: "We've been together",
    nextMilestone: "Next Tradition",
    inDays: (d) => `In ${d} days`,
    ourStory: "Our Chronology",
    settings: "Settings",
    startDate: "Start Date",
    memories: "Memories",
    exportBackup: "Download Memories",
    resetApp: "Reset App",
    startCounting: "Start Counting Love",
    whenBegan: "When did it begin?",
    selectDate: "Select the day your story started.",
    daysOfLove: "Days of Love",
    dailyInsp: "Daily Inspiration",
    genNote: "Generate Note",
    writing: "Writing something sweet...",
    tapToGen: "Tap for a love note",
    addMemory: "Add Memory",
    language: "Language",
    captureToday: "Capture",
    specialDates: "Special Dates",
    addEvent: "Add Event",
    eventName: "Event Name",
    eventDate: "Date",
    delete: "Delete",
    bigDayTitle: "A Monumental Day",
    congrats: "Congratulations on reaching",
    chronology: "Our Chronology",
    whatYouFeel: "What made you smile today?",
    saveMoment: "Save Memory",
    cancel: "Cancel",
    writeCaption: "Laughing all night eating pizza...",
    prompts: [
      "What are you grateful for right now?",
      "A moment you want to freeze in time?",
      "How did they make you smile today?",
      "The best part of today was...",
      "What do you love about us today?"
    ],
    navChronology: "Chronology",
    navHome: "Home",
    navBack: "Back",
    // Onboarding & Connection
    step1Title: "When did your story begin?",
    step1Desc: "Select the day it all started.",
    step2Title: "Invite your partner",
    step2Desc: "Love is a shared space. Share this code to connect instantly.",
    yourCode: "YOUR INVITE CODE",
    enterCode: "Enter Partner's Code",
    connectBtn: "Connect",
    skipBtn: "Do this later",
    copyBtn: "Copy Code",
    copied: "Copied!",
    step3Title: "Just for you two",
    step3Desc: "Your private space is ready. No admins, just equal partners.",
    letsGo: "Enter Love",
    statusSolo: "Waiting for partner",
    statusTogether: "Together",
    connection: "Connection",
    partner: "Partner",
    disconnectTitle: "Leave Space",
    disconnectDesc: "If paths diverge, you can leave this space. We recommend saving your memories first.",
    leaveSpace: "Leave Space",
    waitingForPartner: "Waiting for partner...",
    // New Add Flow
    addToLove: "Add to your story",
    addPhotoOption: "New Memory",
    addPhotoDesc: "Capture a moment in time.",
    addEventOption: "Special Date",
    addEventDesc: "Anniversary, Trip, or Holiday.",
    eventType: "What kind of day?",
    typeAnniversary: "Anniversary",
    typeVacation: "Trip / Vacation",
    typeHoliday: "Holiday",
    typeCustom: "Custom",
    saveEvent: "Save Date",
    todayIs: "Today is"
  },
  ru: {
    togetherSince: "С 14 сентября",
    daysTogether: "Мы вместе уже",
    nextMilestone: "Следующая традиция",
    inDays: (d) => `Через ${d} дн.`,
    ourStory: "Наша хронология",
    settings: "Настройки",
    startDate: "Дата начала",
    memories: "Воспоминания",
    exportBackup: "Скачать воспоминания",
    resetApp: "Сбросить всё",
    startCounting: "Начать отсчёт",
    whenBegan: "Когда всё началось?",
    selectDate: "Выберите день начала вашей истории.",
    daysOfLove: "Дней любви",
    dailyInsp: "Вдохновение дня",
    genNote: "Получить записку",
    writing: "Пишу что-то нежное...",
    tapToGen: "Нажми для послания",
    addMemory: "Добавить",
    language: "Язык",
    captureToday: "Снять",
    specialDates: "Важные даты",
    addEvent: "Добавить событие",
    eventName: "Название",
    eventDate: "Дата",
    delete: "Удалить",
    bigDayTitle: "Особенный день",
    congrats: "Поздравляем! Вы вместе",
    chronology: "Наша хронология",
    whatYouFeel: "Что ты чувствуешь сегодня?",
    saveMoment: "Сохранить",
    cancel: "Отмена",
    writeCaption: "Смеялись весь вечер и ели пиццу...",
    prompts: [
      "За что ты благодарен(на) сегодня?",
      "Что заставило тебя улыбнуться?",
      "Момент, который хочется запомнить?",
      "Самое теплое чувство за сегодня?",
      "Почему мы — лучшая команда?"
    ],
    navChronology: "Хронология",
    navHome: "Главная",
    navBack: "Назад",
    // Onboarding & Connection
    step1Title: "Когда началась ваша история?",
    step1Desc: "Выберите день, когда вы стали «нами».",
    step2Title: "Пригласи партнёра",
    step2Desc: "Love — это общее пространство. Отправь код, чтобы соединиться.",
    yourCode: "ТВОЙ КОД ПРИГЛАШЕНИЯ",
    enterCode: "Ввести код партнёра",
    connectBtn: "Соединиться",
    skipBtn: "Сделать позже",
    copyBtn: "Скопировать",
    copied: "Скопировано!",
    step3Title: "Только для вас двоих",
    step3Desc: "Ваше пространство готово. Здесь нет главных, только вы.",
    letsGo: "Войти",
    statusSolo: "Ждем партнера",
    statusTogether: "Вместе",
    connection: "Связь",
    partner: "Партнёр",
    disconnectTitle: "Покинуть пространство",
    disconnectDesc: "Если пути расходятся, вы можете покинуть это пространство. Рекомендуем сначала сохранить воспоминания.",
    leaveSpace: "Покинуть пространство",
    waitingForPartner: "Ожидание партнёра...",
    // New Add Flow
    addToLove: "Добавить в историю",
    addPhotoOption: "Воспоминание",
    addPhotoDesc: "Сохрани момент навсегда.",
    addEventOption: "Особая дата",
    addEventDesc: "Годовщина, отпуск или праздник.",
    eventType: "Какой это день?",
    typeAnniversary: "Годовщина",
    typeVacation: "Путешествие",
    typeHoliday: "Праздник",
    typeCustom: "Свой вариант",
    saveEvent: "Сохранить дату",
    todayIs: "Сегодня"
  }
};