import { useEffect } from 'react';
import { client } from '../services/api';
import { runtimeConfig } from '../config/runtimeConfig';

export const useSocket = (userUid: string | null, onMessage: (data: any) => void) => {
  useEffect(() => {
    if (!userUid) return;

    // ID базы (совпадает с `api.ts`, настраивается через env)
    const DATABASE_ID = runtimeConfig.appwrite.databaseId;

    try {
      // Важно: используем обратные кавычки ` и правильный путь
      const unsubscribe = client.subscribe(
        [
          `databases.${DATABASE_ID}.collections.pairs.documents`,
          `databases.${DATABASE_ID}.collections.memories.documents`
        ],
        (response) => {
          console.log("🔔 Получен сигнал из облака:", response);
          onMessage({
            type: 'updated',
            payload: response.payload
          });
        }
      );

      return () => unsubscribe();
    } catch (err) {
      console.error("Ошибка Realtime соединения:", err);
    }
  }, [userUid, onMessage]);
};