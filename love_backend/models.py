# models.py
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from enum import Enum

class AuthType(str, Enum):
    PHONE = "phone"
    APPLE = "apple"

class UserAuth(BaseModel):
    """Модель для входа/регистрации пользователя"""
    uid: str  # UID от Firebase Auth (телефон или Apple ID)
    auth_type: AuthType

class CreatePairRequest(BaseModel):
    """Запрос на создание пары"""
    start_date: str # ISO формат YYYY-MM-DD

class JoinPairRequest(BaseModel):
    """Запрос на присоединение к паре"""
    invite_code: str

class MemoryType(str, Enum):
    PHOTO = "photo"
    TEXT = "text"
    DATE = "date" # Для особых событий

class MemoryCreate(BaseModel):
    type: str = "photo"  # 'photo' или 'event'
    content: str  # сама картинка (base64) или imageUrl
    note: Optional[str] = None
    date: str
    dayCount: Optional[int] = 0

class MemoryResponse(MemoryCreate):
    """Модель отдачи воспоминания (добавляем ID)"""
    id: str
    timestamp: datetime

class PairResponse(BaseModel):
    """Полная модель пары для клиента"""
    pair_id: str
    start_date: str
    status: str = "together" # или "waiting"
    invite_code: Optional[str] = None
    memories: List[MemoryResponse] = []