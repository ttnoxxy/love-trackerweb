/**
 * End-to-End Encryption Module
 * Использует Web Crypto API для шифрования данных на клиенте
 * перед отправкой на сервер
 */

// Генерируем или получаем ключ шифрования для пары
export class E2EEncryption {
  private static readonly ALGORITHM = 'AES-GCM';
  private static readonly KEY_LENGTH = 256;
  private static readonly IV_LENGTH = 12; // 96 бит для GCM

  /**
   * Генерирует ключ шифрования из парольной фразы (invite code + user secret)
   */
  static async deriveKey(
    inviteCode: string,
    userSecret: string = ''
  ): Promise<CryptoKey> {
    const password = `${inviteCode}-${userSecret}`;
    const encoder = new TextEncoder();
    const passwordData = encoder.encode(password);

    // Импортируем пароль как ключ
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordData,
      { name: 'PBKDF2' },
      false,
      ['deriveBits', 'deriveKey']
    );

    // Используем PBKDF2 для получения ключа
    const salt = encoder.encode('love-app-salt'); // Можно сделать уникальным для пары
    const key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      {
        name: this.ALGORITHM,
        length: this.KEY_LENGTH,
      },
      false,
      ['encrypt', 'decrypt']
    );

    return key;
  }

  /**
   * Шифрует данные
   */
  static async encrypt(
    data: string,
    key: CryptoKey
  ): Promise<{ encrypted: string; iv: string }> {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);

    // Генерируем случайный IV
    const iv = crypto.getRandomValues(new Uint8Array(this.IV_LENGTH));

    // Шифруем
    const encryptedBuffer = await crypto.subtle.encrypt(
      {
        name: this.ALGORITHM,
        iv: iv,
      },
      key,
      dataBuffer
    );

    // Конвертируем в base64 для хранения
    const encryptedArray = new Uint8Array(encryptedBuffer);
    const encryptedBase64 = this.arrayBufferToBase64(encryptedArray);
    const ivBase64 = this.arrayBufferToBase64(iv);

    return {
      encrypted: encryptedBase64,
      iv: ivBase64,
    };
  }

  /**
   * Дешифрует данные
   */
  static async decrypt(
    encryptedData: { encrypted: string; iv: string },
    key: CryptoKey
  ): Promise<string> {
    const encryptedArray = new Uint8Array(this.base64ToArrayBuffer(encryptedData.encrypted));
    const ivArray = new Uint8Array(this.base64ToArrayBuffer(encryptedData.iv));

    // Дешифруем
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: this.ALGORITHM,
        iv: ivArray,
      },
      key,
      encryptedArray
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedBuffer);
  }

  /**
   * Шифрует объект (для удобства работы с данными)
   */
  static async encryptObject<T extends Record<string, any>>(
    obj: T,
    key: CryptoKey,
    fieldsToEncrypt: (keyof T)[]
  ): Promise<T & { _encrypted?: boolean }> {
    const encrypted: any = { ...obj, _encrypted: true };

    for (const field of fieldsToEncrypt) {
      if (obj[field] && typeof obj[field] === 'string') {
        const encryptedData = await this.encrypt(obj[field] as string, key);
        encrypted[field] = JSON.stringify(encryptedData);
      }
    }

    return encrypted;
  }

  /**
   * Дешифрует объект
   */
  static async decryptObject<T extends Record<string, any>>(
    obj: T,
    key: CryptoKey,
    fieldsToDecrypt: (keyof T)[]
  ): Promise<T> {
    const decrypted: any = { ...obj };

    for (const field of fieldsToDecrypt) {
      if (obj[field] && typeof obj[field] === 'string') {
        try {
          const encryptedData = JSON.parse(obj[field] as string);
          if (encryptedData.encrypted && encryptedData.iv) {
            decrypted[field] = await this.decrypt(encryptedData, key);
          }
        } catch (e) {
          // Если не удалось распарсить, возможно это незашифрованные данные
          console.warn(`Failed to decrypt field ${String(field)}:`, e);
        }
      }
    }

    delete decrypted._encrypted;
    return decrypted;
  }

  // Вспомогательные функции для конвертации
  private static arrayBufferToBase64(buffer: Uint8Array): string {
    const binary = String.fromCharCode(...buffer);
    return btoa(binary);
  }

  private static base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

