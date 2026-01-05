import { useState, useEffect, useCallback } from 'react';
import { E2EEncryption } from '../utils/encryption';

/**
 * Хук для работы с E2E шифрованием
 * Управляет ключом шифрования на основе invite code
 */
export const useEncryption = (inviteCode: string | null) => {
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const initEncryption = async () => {
      if (!inviteCode) {
        setEncryptionKey(null);
        setIsReady(false);
        return;
      }

      try {
        // Получаем или создаем user secret (можно хранить в localStorage)
        let userSecret = localStorage.getItem('user_secret');
        if (!userSecret) {
          // Генерируем уникальный секрет для пользователя
          userSecret = crypto.randomUUID();
          localStorage.setItem('user_secret', userSecret);
        }

        // Генерируем ключ из invite code и user secret
        const key = await E2EEncryption.deriveKey(inviteCode, userSecret);
        setEncryptionKey(key);
        setIsReady(true);
      } catch (error) {
        console.error('Ошибка инициализации шифрования:', error);
        setIsReady(false);
      }
    };

    initEncryption();
  }, [inviteCode]);

  const encryptData = useCallback(async (data: string): Promise<{ encrypted: string; iv: string } | null> => {
    if (!encryptionKey || !isReady) {
      return null; // Если шифрование недоступно, возвращаем null
    }
    return await E2EEncryption.encrypt(data, encryptionKey);
  }, [encryptionKey, isReady]);

  const decryptData = useCallback(async (encryptedData: { encrypted: string; iv: string }): Promise<string | null> => {
    if (!encryptionKey || !isReady) {
      return null;
    }
    try {
      return await E2EEncryption.decrypt(encryptedData, encryptionKey);
    } catch (error) {
      console.error('Ошибка дешифрования:', error);
      return null;
    }
  }, [encryptionKey, isReady]);

  return {
    encryptionKey,
    isReady,
    encryptData,
    decryptData,
  };
};

