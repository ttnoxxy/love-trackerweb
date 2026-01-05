# utils.py
import random
import string
import hashlib
from datetime import datetime, timedelta

def generate_invite_code(length=6) -> str:
    """Генерирует случайный код из букв и цифр"""
    chars = string.ascii_uppercase + string.digits
    return ''.join(random.choice(chars) for _ in range(length))

def hash_invite_code(code: str) -> str:
    """Создает хеш от кода приглашения для поиска (SHA-256)"""
    return hashlib.sha256(code.encode('utf-8')).hexdigest()

def is_code_valid(created_at: datetime, hours_valid=72) -> bool:
    """Проверяет, не истек ли срок действия кода"""
    if not created_at:
        return False
    # В Firestore datetime приходит с часовым поясом, приводим к naive или aware корректно
    # Для простоты считаем, что все в UTC
    now = datetime.utcnow().replace(tzinfo=None)
    created = created_at.replace(tzinfo=None)
    return now - created < timedelta(hours=hours_valid)