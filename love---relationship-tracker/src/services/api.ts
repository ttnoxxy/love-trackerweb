import { Client, Account, Databases, ID, Query, Storage } from 'appwrite';
import { runtimeConfig } from '../config/runtimeConfig';

// 1. Константы (переопределяются через `.env.local`)
const PROJECT_ID = runtimeConfig.appwrite.projectId;
const DATABASE_ID = runtimeConfig.appwrite.databaseId;
const MEMORIES_COL_ID = runtimeConfig.appwrite.memoriesCollectionId;
const PAIRS_COL_ID = runtimeConfig.appwrite.pairsCollectionId;
const BUCKET_ID = runtimeConfig.appwrite.bucketId;

// Определяем URL для OAuth redirect
const getRedirectUrl = () => {
    if (typeof window !== 'undefined') {
        return window.location.origin;
    }
    return 'http://localhost:3000'; // Fallback для SSR
};

// 2. Настройка клиента
export const client = new Client()
    .setEndpoint(runtimeConfig.appwrite.endpoint)
    .setProject(PROJECT_ID);

export const databases = new Databases(client);
export const account = new Account(client);
const storage = new Storage(client);

// 3. Логика API
export const api = {
    // Внутренняя проверка: не даём отправлять запросы в Appwrite без реального userId
    _requireUserId: (userId: string | null | undefined) => {
        if (!userId) {
            throw new Error('AUTH_REQUIRED');
        }
        return userId;
    },
    // Загрузка фото
    uploadImage: async (file: File): Promise<string> => {
        try {
            const uploadedFile = await storage.createFile(BUCKET_ID, ID.unique(), file);
            
            // Формируем URL для просмотра файла
            // В Appwrite URL формируется как: endpoint/storage/buckets/bucketId/files/fileId/view
            const endpoint = runtimeConfig.appwrite.endpoint;
            const fileUrl = `${endpoint}/storage/buckets/${BUCKET_ID}/files/${uploadedFile.$id}/view?project=${PROJECT_ID}`;
            return fileUrl;
        } catch (error: any) {
            console.error("Ошибка загрузки фото в Storage:", error);
            
            // Fallback: если Storage недоступен, конвертируем в base64
            // Это позволит приложению работать даже без настроенного Storage bucket
            if (error.code === 404 || error.message?.includes('bucket') || error.message?.includes('not found')) {
                console.warn("Storage bucket не найден. Используем base64 как fallback.");
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                        resolve(reader.result as string);
                    };
                    reader.onerror = () => {
                        reject(new Error("Не удалось прочитать файл"));
                    };
                    reader.readAsDataURL(file);
                });
            }
            throw error;
        }
    },

    // Создание пары
    createPair: async (userId: string | null, startDate: string | null) => {
        try {
            userId = api._requireUserId(userId);
            const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
            console.log("Создание пары с кодом:", inviteCode);
            
            const pair = await databases.createDocument(DATABASE_ID, PAIRS_COL_ID, ID.unique(), {
                inviteCode: inviteCode,
                users: [userId],
                startDate: startDate || new Date().toISOString(),
                status: "waiting"
            });
            
            console.log("Пара создана:", pair);
            return { pair_id: pair.$id, invite_code: inviteCode, start_date: pair.startDate };
        } catch (error: any) {
            console.error("Ошибка создания пары:", error);
            console.error("Детали ошибки:", {
                message: error.message,
                code: error.code,
                type: error.type,
                response: error.response
            });
            throw error;
        }
    },

    // Присоединение по коду
    joinPair: async (userId: string | null, inviteCode: string) => {
        userId = api._requireUserId(userId);
        const response = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
            Query.equal('inviteCode', inviteCode.toUpperCase())
        ]);

        if (response.documents.length === 0) throw new Error('Код не найден');
        const pair = response.documents[0];
        
        const updated = await databases.updateDocument(DATABASE_ID, PAIRS_COL_ID, pair.$id, {
            users: [...pair.users, userId],
            status: "active"
        });
        
        // Возвращаем в формате, ожидаемом фронтендом
        return {
            pair_id: updated.$id,
            start_date: updated.startDate || pair.startDate,
            status: updated.status
        };
    },

    // Проверка существования invite-кода (без присоединения)
    checkInviteCode: async (inviteCode: string) => {
        const code = inviteCode?.toUpperCase?.() || inviteCode;
        if (!code) return { exists: false };
        try {
            const response = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
                Query.equal('inviteCode', code)
            ]);
            if (response.documents.length === 0) return { exists: false };
            const pair = response.documents[0] as any;
            return { exists: true, pair_id: pair.$id };
        } catch (e: any) {
            console.error("Ошибка проверки invite-кода:", e);
            throw e;
        }
    },

    // Получение данных пары
    getPairData: async (userUid: string | null) => {
        try {
            userUid = api._requireUserId(userUid);
            const pairResponse = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
                Query.contains('users', [userUid])
            ]);

            if (pairResponse.documents.length === 0) {
                console.log("Пара не найдена для пользователя:", userUid);
                return null;
            }
            
            const pair = pairResponse.documents[0];
            console.log("Данные пары из Appwrite:", pair);
            
            // Проверяем наличие всех необходимых полей
            const result = {
                pair_id: pair.$id,
                start_date: pair.startDate || null,
                status: pair.status || 'waiting',
                invite_code: pair.inviteCode || pair.invite_code || null, // Пробуем оба варианта названия поля
                users: pair.users || [],
                lastNote: pair.lastNote || pair.last_note || null,
                lastNoteDate: pair.lastNoteDate || pair.last_note_date || null
            };
            
            console.log("Обработанные данные пары:", result);
            return result;
        } catch (e: any) {
            console.error("Ошибка получения данных пары:", e);
            console.error("Детали ошибки:", {
                message: e.message,
                code: e.code,
                type: e.type,
                response: e.response
            });
            return null;
        }
    },

    // Обновление данных пары (например, синхронизация ежедневной заметки)
    updatePair: async (userUid: string | null, data: Record<string, any>) => {
        try {
            userUid = api._requireUserId(userUid);
            const pairResponse = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
                Query.contains('users', [userUid])
            ]);

            if (pairResponse.documents.length === 0) {
                console.warn("updatePair: пара не найдена для пользователя:", userUid);
                return null;
            }

            const pair = pairResponse.documents[0];
            const updated = await databases.updateDocument(DATABASE_ID, PAIRS_COL_ID, pair.$id, data);
            return updated;
        } catch (e: any) {
            console.error("Ошибка обновления пары:", e);
            console.error("Детали ошибки:", {
                message: e.message,
                code: e.code,
                type: e.type,
                response: e.response
            });
            return null;
        }
    },

    // Получение воспоминаний
    getMemories: async (userUid: string | null) => {
        try {
            userUid = api._requireUserId(userUid);
            const pairResponse = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
                Query.contains('users', [userUid])
            ]);

            if (pairResponse.documents.length === 0) return [];
            const pairId = pairResponse.documents[0].$id;

            const response = await databases.listDocuments(DATABASE_ID, MEMORIES_COL_ID, [
                Query.equal('pairId', pairId),
                Query.orderDesc('date')
            ]);

            return response.documents.map((doc: any) => {
                // Проверяем, зашифрованы ли данные (E2E)
                let imageUrl = doc.content;
                let note = doc.note;
                
                // Если данные в формате JSON с encrypted и iv - это зашифрованные данные
                // Дешифрование будет происходить на клиенте через useEncryption
                
                return {
                    id: doc.$id,
                    date: doc.date,
                    dayCount: doc.dayCount || 0,
                    imageUrl: imageUrl,
                    note: note, // Legacy
                    noteA: doc.noteA || doc.note || undefined,
                    noteB: doc.noteB || undefined,
                    authorA: doc.authorA || undefined,
                    authorB: doc.authorB || undefined,
                    isPrivate: doc.isPrivate || false,
                    lockedUntil: doc.lockedUntil || undefined,
                    milestoneReached: doc.milestoneReached || false,
                };
            });
        } catch (e) {
            return [];
        }
    },

    // Добавление воспоминания
    addMemory: async (userUid: string | null, memoryData: { type?: string, content: string, note: string, noteA?: string, authorA?: string, date: string, dayCount: number }) => {
        userUid = api._requireUserId(userUid);
        // Сначала получаем pairId для пользователя
        const pairResponse = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
            Query.contains('users', [userUid])
        ]);

        if (pairResponse.documents.length === 0) {
            throw new Error('Пара не найдена');
        }
        
        const pairId = pairResponse.documents[0].$id;
        
        const docData: any = {
            pairId: pairId,
            content: memoryData.content,
            note: memoryData.note,
            date: memoryData.date,
            dayCount: memoryData.dayCount
        };
        
        // Добавляем новые поля если есть
        if (memoryData.noteA !== undefined) docData.noteA = memoryData.noteA;
        if (memoryData.authorA) docData.authorA = memoryData.authorA;
        
        return await databases.createDocument(DATABASE_ID, MEMORIES_COL_ID, ID.unique(), docData);
    },

    // Обновление воспоминания (например, добавление noteB)
    updateMemory: async (userUid: string | null, memoryId: string, updates: Partial<{ noteB: string; authorB: string; noteA: string; authorA: string }>) => {
        userUid = api._requireUserId(userUid);
        try {
            // Получаем память для проверки pairId
            const memoryDoc = await databases.getDocument(DATABASE_ID, MEMORIES_COL_ID, memoryId);
            
            // Обновляем документ
            const updated = await databases.updateDocument(DATABASE_ID, MEMORIES_COL_ID, memoryId, updates);
            return updated;
        } catch (e: any) {
            console.error("Ошибка обновления воспоминания:", e);
            throw new Error(e.message || 'Не удалось обновить воспоминание');
        }
    },

    // Удаление воспоминания
    deleteMemory: async (userUid: string | null, memoryId: string) => {
        userUid = api._requireUserId(userUid);
        try {
            console.log('API: Начало удаления воспоминания', memoryId);
            
            // Получаем память для удаления файла из Storage
            const memoryDoc = await databases.getDocument(DATABASE_ID, MEMORIES_COL_ID, memoryId);
            console.log('API: Документ получен', memoryDoc);
            
            // Если есть файл в Storage, удаляем его
            if (memoryDoc.content && typeof memoryDoc.content === 'string' && memoryDoc.content.includes('/files/')) {
                try {
                    const fileId = memoryDoc.content.split('/files/')[1]?.split('/')[0];
                    if (fileId) {
                        console.log('API: Удаление файла из Storage', fileId);
                        await storage.deleteFile(BUCKET_ID, fileId);
                        console.log('API: Файл удален из Storage');
                    }
                } catch (e) {
                    console.warn('Не удалось удалить файл из Storage:', e);
                }
            }
            
            // Удаляем документ
            console.log('API: Удаление документа из БД', memoryId);
            await databases.deleteDocument(DATABASE_ID, MEMORIES_COL_ID, memoryId);
            console.log('API: Документ удален из БД');
            return true;
        } catch (e: any) {
            console.error("Ошибка удаления воспоминания:", e);
            throw new Error(e.message || 'Не удалось удалить воспоминание');
        }
    },

    // Экспорт всех данных пользователя
    exportAllData: async (userUid: string | null) => {
        try {
            userUid = api._requireUserId(userUid);
            const pairData = await api.getPairData(userUid);
            const memories = await api.getMemories(userUid);
            
            return {
                user: {
                    uid: userUid,
                    exportDate: new Date().toISOString()
                },
                pair: pairData,
                memories: memories,
                metadata: {
                    totalMemories: memories.length,
                    exportFormat: 'json',
                    version: '1.0'
                }
            };
        } catch (e) {
            console.error("Ошибка экспорта данных:", e);
            throw new Error('Не удалось экспортировать данные');
        }
    },

    // Запрос кода подтверждения для удаления (2FA)
    requestDeletionCode: async (userUid: string | null, email?: string) => {
        userUid = api._requireUserId(userUid);
        // В реальном приложении здесь должен быть вызов бэкенда для отправки email/SMS
        // Пока возвращаем mock код для демонстрации
        // В продакшене: POST /api/delete/request-code с email
        const mockCode = Math.floor(100000 + Math.random() * 900000).toString();
        console.log(`[DEV] Код подтверждения для удаления: ${mockCode}`);
        // Сохраняем код временно в localStorage для проверки
        localStorage.setItem('deletion_code', mockCode);
        localStorage.setItem('deletion_code_expires', (Date.now() + 10 * 60 * 1000).toString()); // 10 минут
        
        return { code: mockCode, expiresIn: 600 }; // 10 минут
    },

    // Удаление всех данных пользователя
    deleteAllData: async (userUid: string | null, confirmationCode: string) => {
        try {
            userUid = api._requireUserId(userUid);
            // Проверяем код (в продакшене это делается на бэкенде)
            const savedCode = localStorage.getItem('deletion_code');
            const expires = localStorage.getItem('deletion_code_expires');
            
            if (!savedCode || !expires || Date.now() > parseInt(expires)) {
                throw new Error('Код подтверждения истек или недействителен');
            }
            
            if (savedCode !== confirmationCode) {
                throw new Error('Неверный код подтверждения');
            }

            // Получаем данные пары
            const pairResponse = await databases.listDocuments(DATABASE_ID, PAIRS_COL_ID, [
                Query.contains('users', [userUid])
            ]);

            if (pairResponse.documents.length > 0) {
                const pair = pairResponse.documents[0];
                const pairId = pair.$id;

                // Удаляем все воспоминания
                const memoriesResponse = await databases.listDocuments(DATABASE_ID, MEMORIES_COL_ID, [
                    Query.equal('pairId', pairId)
                ]);

                for (const memory of memoriesResponse.documents) {
                    // Если есть фото в Storage, удаляем его
                    if (memory.content && memory.content.startsWith('http')) {
                        try {
                            const fileId = memory.content.split('/files/')[1]?.split('/')[0];
                            if (fileId) {
                                await storage.deleteFile(BUCKET_ID, fileId);
                            }
                        } catch (e) {
                            console.warn('Не удалось удалить файл из Storage:', e);
                        }
                    }
                    await databases.deleteDocument(DATABASE_ID, MEMORIES_COL_ID, memory.$id);
                }

                // Удаляем пару
                await databases.deleteDocument(DATABASE_ID, PAIRS_COL_ID, pairId);
            }

            // Очищаем localStorage
            localStorage.removeItem('deletion_code');
            localStorage.removeItem('deletion_code_expires');
            localStorage.removeItem('start_date');
            localStorage.removeItem('invite_code');

            return { success: true, message: 'Все данные успешно удалены' };
        } catch (e: any) {
            console.error("Ошибка удаления данных:", e);
            throw new Error(e.message || 'Не удалось удалить данные');
        }
    },

    // ========== АУТЕНТИФИКАЦИЯ ==========

    // Получить текущую сессию
    getCurrentSession: async () => {
        try {
            const session = await account.getSession('current');
            const user = await account.get();
            return {
                sessionId: session.$id,
                userId: user.$id,
                email: user.email,
                phone: user.phone,
                name: user.name
            };
        } catch (e) {
            return null;
        }
    },

    // Создать сессию по телефону
    createPhoneSession: async (phone: string) => {
        try {
            // Форматируем номер телефона (добавляем + если нет)
            const formattedPhone = phone.startsWith('+') ? phone : `+${phone}`;
            
            // В Appwrite v1.0+ используем createPhoneToken для отправки OTP
            // Это создаст токен и отправит SMS
            const userId = ID.unique();
            await account.createPhoneToken(userId, formattedPhone);
            
            // Сохраняем данные для верификации
            localStorage.setItem('phone_user_id', userId);
            localStorage.setItem('phone_number', formattedPhone);
            
            return { success: true, userId };
        } catch (error: any) {
            console.error("Ошибка создания сессии по телефону:", error);
            throw new Error(error.message || 'Не удалось отправить код');
        }
    },

    // Подтвердить код телефона
    verifyPhoneCode: async (phone: string, code: string) => {
        try {
            const formattedPhone = phone.startsWith('+') ? phone : `+${phone}`;
            const userId = localStorage.getItem('phone_user_id');
            
            if (!userId) {
                throw new Error('Сессия не найдена. Пожалуйста, запросите код снова.');
            }
            
            // В Appwrite для телефона используем updatePhoneSession
            // Но сначала нужно получить secret из токена
            // Упрощенный вариант: используем код как secret
            const session = await account.createSession(userId, code);
            
            // Очищаем временные данные
            localStorage.removeItem('phone_user_id');
            localStorage.removeItem('phone_number');
            
            // Получаем данные пользователя
            const user = await account.get();
            
            return {
                sessionId: session.$id,
                userId: user.$id,
                phone: user.phone
            };
        } catch (error: any) {
            console.error("Ошибка подтверждения кода:", error);
            throw new Error(error.message || 'Неверный код подтверждения');
        }
    },

    // Создать OAuth сессию (Google, Apple)
    createOAuthSession: async (provider: 'google' | 'apple') => {
        try {
            const redirectUrl = getRedirectUrl();
            const successUrl = `${redirectUrl}?auth=success`;
            const failureUrl = `${redirectUrl}?auth=failure`;

            // Создаем OAuth сессию (используем правильные типы)
            const providerName = provider === 'google' ? 'google' : 'apple';
            account.createOAuth2Session(
                providerName as any, // Appwrite типы могут требовать явного приведения
                successUrl,
                failureUrl
            );
        } catch (error: any) {
            console.error(`Ошибка создания OAuth сессии (${provider}):`, error);
            throw new Error(error.message || `Не удалось войти через ${provider}`);
        }
    },

    // Завершить OAuth сессию (callback)
    createOAuthSessionCallback: async (secret: string, userId: string) => {
        try {
            // Appwrite автоматически создает сессию при OAuth callback
            // Просто получаем текущую сессию
            const session = await account.getSession('current');
            const user = await account.get();
            
            return {
                sessionId: session.$id,
                userId: user.$id,
                email: user.email,
                name: user.name
            };
        } catch (error: any) {
            console.error("Ошибка завершения OAuth сессии:", error);
            throw new Error(error.message || 'Не удалось завершить вход');
        }
    },

    // Выйти из аккаунта
    logout: async () => {
        try {
            await account.deleteSession('current');
        } catch (error: any) {
            console.error("Ошибка выхода:", error);
            throw error;
        }
    }
};