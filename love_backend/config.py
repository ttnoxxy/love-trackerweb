# config.py
import firebase_admin
from firebase_admin import credentials, firestore
import os

# Путь к вашему файлу ключей Firebase
# В продакшене лучше использовать переменные окружения, но для старта так нагляднее
CRED_PATH = "serviceAccount.json"

def init_firebase():
    """
    Инициализация Firebase Admin SDK.
    Проверяет, не инициализировано ли приложение уже, чтобы избежать ошибок при перезагрузке.
    """
    if not firebase_admin._apps:
        if os.path.exists(CRED_PATH):
            cred = credentials.Certificate(CRED_PATH)
            firebase_admin.initialize_app(cred)
            print("🔥 Firebase успешно инициализирован")
        else:
            print("⚠️ ОШИБКА: Файл serviceAccount.json не найден!")
            # В реальном проекте тут стоит бросить исключение
    
    return firestore.client()

# Создаем клиент БД, который будем импортировать в других файлах
db = init_firebase()