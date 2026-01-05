# encryption.py
"""
Модуль для шифрования данных перед сохранением в базу данных.
Использует AES-256-GCM для симметричного шифрования.
"""
import os
import base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

def get_encryption_key():
    """
    Получает ключ шифрования из переменной окружения.
    Если ключа нет, генерирует его (для разработки).
    В ПРОДАКШЕНЕ: обязательно установите ENCRYPTION_KEY в переменных окружения!
    """
    key_str = os.getenv('ENCRYPTION_KEY')
    
    if not key_str:
        # Для разработки: используем дефолтный ключ (НЕ ИСПОЛЬЗУЙТЕ В ПРОДАКШЕНЕ!)
        print("⚠️ ВНИМАНИЕ: ENCRYPTION_KEY не установлен, используется дефолтный ключ!")
        key_str = "default-dev-key-change-in-production-32chars!!"
    
    # Преобразуем строку в байты и дополняем/обрезаем до 32 байт (256 бит)
    key_bytes = key_str.encode('utf-8')
    if len(key_bytes) < 32:
        key_bytes = key_bytes.ljust(32, b'0')
    elif len(key_bytes) > 32:
        key_bytes = key_bytes[:32]
    
    return key_bytes

def encrypt_data(plaintext: str) -> str:
    """
    Шифрует строку данных используя AES-256-GCM.
    
    Args:
        plaintext: Исходная строка для шифрования
        
    Returns:
        Base64-encoded строка с зашифрованными данными и nonce
    """
    if not plaintext:
        return plaintext
    
    try:
        key = get_encryption_key()
        
        # Генерируем AESGCM объект
        aesgcm = AESGCM(key)
        
        # Генерируем случайный nonce (12 байт для GCM)
        nonce = os.urandom(12)
        
        # Шифруем данные
        plaintext_bytes = plaintext.encode('utf-8')
        ciphertext = aesgcm.encrypt(nonce, plaintext_bytes, None)
        
        # Объединяем nonce и ciphertext, кодируем в base64
        encrypted_data = nonce + ciphertext
        encrypted_b64 = base64.b64encode(encrypted_data).decode('utf-8')
        
        return encrypted_b64
    except Exception as e:
        print(f"Ошибка шифрования: {e}")
        raise

def decrypt_data(encrypted_b64: str) -> str:
    """
    Дешифрует зашифрованную строку.
    
    Args:
        encrypted_b64: Base64-encoded строка с зашифрованными данными
        
    Returns:
        Расшифрованная строка
    """
    if not encrypted_b64:
        return encrypted_b64
    
    try:
        key = get_encryption_key()
        
        # Декодируем из base64
        encrypted_data = base64.b64decode(encrypted_b64.encode('utf-8'))
        
        # Извлекаем nonce (первые 12 байт) и ciphertext
        nonce = encrypted_data[:12]
        ciphertext = encrypted_data[12:]
        
        # Дешифруем
        aesgcm = AESGCM(key)
        plaintext_bytes = aesgcm.decrypt(nonce, ciphertext, None)
        
        return plaintext_bytes.decode('utf-8')
    except Exception as e:
        print(f"Ошибка дешифрования: {e}")
        # Если не удалось дешифровать, возможно это старые незашифрованные данные
        # Возвращаем как есть
        return encrypted_b64

def encrypt_dict_fields(data: dict, fields_to_encrypt: list) -> dict:
    """
    Шифрует указанные поля в словаре.
    
    Args:
        data: Словарь с данными
        fields_to_encrypt: Список полей для шифрования
        
    Returns:
        Словарь с зашифрованными полями
    """
    encrypted_data = data.copy()
    
    for field in fields_to_encrypt:
        if field in encrypted_data and encrypted_data[field] is not None:
            try:
                encrypted_data[field] = encrypt_data(str(encrypted_data[field]))
            except Exception as e:
                print(f"Ошибка шифрования поля {field}: {e}")
                # В случае ошибки оставляем как есть
    
    return encrypted_data

def decrypt_dict_fields(data: dict, fields_to_decrypt: list) -> dict:
    """
    Дешифрует указанные поля в словаре.
    
    Args:
        data: Словарь с зашифрованными данными
        fields_to_decrypt: Список полей для дешифрования
        
    Returns:
        Словарь с расшифрованными полями
    """
    decrypted_data = data.copy()
    
    for field in fields_to_decrypt:
        if field in decrypted_data and decrypted_data[field] is not None:
            try:
                decrypted_data[field] = decrypt_data(str(decrypted_data[field]))
            except Exception as e:
                print(f"Ошибка дешифрования поля {field}: {e}")
                # Если не удалось дешифровать, возможно это незашифрованные данные
                # Оставляем как есть
    
    return decrypted_data

