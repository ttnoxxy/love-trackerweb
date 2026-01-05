# main.py
from fastapi import FastAPI, HTTPException, Depends, Header, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from config import db
from models import *
from managers import manager
from utils import generate_invite_code, is_code_valid, hash_invite_code
from encryption import encrypt_dict_fields, decrypt_dict_fields
from datetime import datetime
from google.cloud import firestore

import uuid
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Love App Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Временно разрешим всем, чтобы точно заработало
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"] # Позволяет браузеру видеть кастомные заголовки
)

# --- ЗАВИСИМОСТИ (DEPENDENCIES) ---

async def get_current_user(x_user_uid: str = Header(...)):
    """
    Получает текущего пользователя.
    В ПРОДАКШЕНЕ: Здесь должна быть проверка JWT токена Firebase:
    decoded_token = auth.verify_id_token(token)
    uid = decoded_token['uid']
    """
    if not x_user_uid:
        raise HTTPException(status_code=401, detail="Missing Auth Header")
    
    # Ищем пользователя в БД, если нет - создаем "заглушку" профиля
    user_ref = db.collection('users').document(x_user_uid)
    user_doc = user_ref.get()
    
    if not user_doc.exists:
        # Автоматическая регистрация при первом входе
        user_ref.set({
            "uid": x_user_uid,
            "created_at": datetime.utcnow(),
            "pair_id": None
        })
        return {"uid": x_user_uid, "pair_id": None}
    
    return user_doc.to_dict()

# --- API ENDPOINTS ---

@app.post("/pair/create", response_model=PairResponse)
async def create_pair(request: CreatePairRequest, user: dict = Depends(get_current_user)):
    print(f"\n--- ПОПЫТКА СОЗДАНИЯ ПАРЫ ---")
    print(f"Пользователь: {user.get('uid')}")
    print(f"Текущий pair_id пользователя в БД: {user.get('pair_id')}")

    # 1. Проверка на существующую пару
    if user.get("pair_id"):
        print(f"ОШИБКА: У пользователя уже есть пара {user.get('pair_id')}")
        raise HTTPException(status_code=400, detail="У вас уже есть пара")

    try:
        # 2. Генерация данных
        pair_id = str(uuid.uuid4())
        invite_code = generate_invite_code()
        print(f"Генерируем: ID={pair_id}, Код={invite_code}")

        pair_data = {
            "id": pair_id,
            "start_date": request.start_date,
            "members": [user['uid']],
            "invite_code": invite_code,
            "invite_code_hash": hash_invite_code(invite_code),  # Хеш для поиска
            "invite_created_at": datetime.utcnow(),
            "is_full": False,
            "created_at": datetime.utcnow()
        }
        
        # Шифруем чувствительные данные перед сохранением
        pair_data = encrypt_dict_fields(pair_data, ['start_date', 'invite_code'])

        # 3. Запись в БД через Batch
        batch = db.batch()
        pair_ref = db.collection('pairs').document(pair_id)
        user_ref = db.collection('users').document(user['uid'])
        
        batch.set(pair_ref, pair_data)
        batch.update(user_ref, {"pair_id": pair_id})
        await batch.commit()

        print(f"УСПЕХ: Пара создана!")
        # Возвращаем незашифрованные данные для ответа
        return PairResponse(
            pair_id=pair_id,
            start_date=request.start_date,
            status="waiting",
            invite_code=invite_code
        )

    except Exception as e:
        print(f"КРИТИЧЕСКАЯ ОШИБКА: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Ошибка базы данных: {str(e)}")

@app.post("/pair/join", response_model=PairResponse)
async def join_pair(request: JoinPairRequest, user: dict = Depends(get_current_user)):
    """
    Второй участник вводит код и присоединяется к паре.
    """
    if user.get("pair_id"):
        raise HTTPException(status_code=400, detail="У вас уже есть пара")

    # 1. Поиск пары по хешу кода (так как invite_code зашифрован)
    invite_code_hash = hash_invite_code(request.invite_code)
    pairs_query = db.collection('pairs').where("invite_code_hash", "==", invite_code_hash).limit(1).stream()
    
    target_pair = None
    target_pair_id = None
    
    for p in pairs_query:
        target_pair = p.to_dict()
        target_pair_id = p.id
        break
    
    if not target_pair:
        raise HTTPException(status_code=404, detail="Код не найден")
    
    # Дешифруем данные пары
    target_pair = decrypt_dict_fields(target_pair, ['start_date', 'invite_code'])
    
    # Дополнительная проверка: сравниваем расшифрованный код с запрошенным
    if target_pair.get('invite_code') != request.invite_code:
        raise HTTPException(status_code=404, detail="Код не найден")
    
    # 2. Проверки
    if target_pair.get("is_full"):
        raise HTTPException(status_code=400, detail="Эта пара уже сформирована")
    
    if not is_code_valid(target_pair.get("invite_created_at")):
         raise HTTPException(status_code=400, detail="Срок действия кода истек")

    # 3. Добавляем пользователя
    pair_ref = db.collection('pairs').document(target_pair_id)
    user_ref = db.collection('users').document(user['uid'])

    batch = db.batch()
    
    # Обновляем пару: удаляем код (он больше не нужен), ставим статус full
    batch.update(pair_ref, {
        "members": firestore.ArrayUnion([user['uid']]),
        "is_full": True,
        "invite_code": firestore.DELETE_FIELD # Удаляем код безопасности ради
    })
    batch.update(user_ref, {"pair_id": target_pair_id})
    
    await batch.commit()

    first_member_uid = target_pair.get("members")[0]
    await manager.broadcast(first_member_uid, {
        "type": "partner_joined",
        "pair_id": target_pair_id
    })
    
    # Также уведомляем по каналу пары (если они уже там)
    await manager.broadcast(target_pair_id, {
        "type": "partner_joined",
        "pair_id": target_pair_id
    })

    return PairResponse(
        pair_id=target_pair_id,
        start_date=target_pair['start_date'],
        status="together"
    )

@app.get("/memories", response_model=List[MemoryResponse])
async def get_memories(user: dict = Depends(get_current_user)):
    """Получает хронологию воспоминаний"""
    pair_id = user.get("pair_id")
    if not pair_id:
        return []

    # Обрати внимание на использование firestore.Query.DESCENDING
    memories_ref = db.collection('pairs').document(pair_id).collection('memories')
    docs = memories_ref.order_by("timestamp", direction=firestore.Query.DESCENDING).stream()
    
    results = []
    for doc in docs:
        data = doc.to_dict()
        # Дешифруем чувствительные данные
        data = decrypt_dict_fields(data, ['content', 'note'])
        results.append(MemoryResponse(id=doc.id, **data))
        
    return results

@app.post("/memories/add", response_model=MemoryResponse)
async def add_memory(memory: MemoryCreate, user: dict = Depends(get_current_user)):
    """
    Добавляет воспоминание.
    ВАЖНО: Мы не сохраняем author_id в документе памяти,
    чтобы соблюсти требование "общего пространства" без "мое/твое".
    """
    pair_id = user.get("pair_id")
    if not pair_id:
        raise HTTPException(status_code=400, detail="Сначала создайте пару")

    new_mem_ref = db.collection('pairs').document(pair_id).collection('memories').document()
    
    memory_data = memory.dict()
    memory_data["timestamp"] = datetime.utcnow()
    
    # Шифруем чувствительные данные перед сохранением
    memory_data = encrypt_dict_fields(memory_data, ['content', 'note'])
    
    new_mem_ref.set(memory_data)
    
    # Для ответа дешифруем данные обратно
    response_data = decrypt_dict_fields(memory_data.copy(), ['content', 'note'])
    response_data["id"] = new_mem_ref.id

    # Отправляем обновление в реальном времени
    # В to_json(default=str) нужно будет обработать datetime, 
    # но FastAPI делает это автоматически в JSONResponse.
    # Для WS отправим упрощенную версию.
    await manager.broadcast(pair_id, {
        "type": "new_memory",
        "data": {
            "id": new_mem_ref.id,
            "type": memory.type,
            "date": memory.date
        }
    })

    return response_data

@app.post("/pair/exit")
async def exit_pair(user: dict = Depends(get_current_user)):
    """
    Выход из пары.
    Если выходит последний участник - пара удаляется.
    """
    pair_id = user.get("pair_id")
    if not pair_id:
        return {"status": "ok"}

    pair_ref = db.collection('pairs').document(pair_id)
    user_ref = db.collection('users').document(user['uid'])

    # Транзакция на удаление
    # Firestore транзакции сложнее в асинхронном коде, используем простую логику для примера
    
    # 1. Убираем ID у юзера
    user_ref.update({"pair_id": None})
    
    # 2. Убираем юзера из массива пары
    pair_doc = pair_ref.get()
    if pair_doc.exists:
        members = pair_doc.to_dict().get("members", [])
        if user['uid'] in members:
            members.remove(user['uid'])
            
            if len(members) == 0:
                # Если никого не осталось - удаляем пару (и по-хорошему сабколлекцию memories)
                # Удаление коллекций в Firestore требует рекурсии, здесь упростим
                pair_ref.delete()
                print(f"Пара {pair_id} удалена")
            else:
                pair_ref.update({"members": members, "is_full": False})
                # Уведомляем оставшегося
                await manager.broadcast(pair_id, {
                    "type": "partner_left",
                    "message": "Партнер покинул пространство"
                })

    return {"status": "left"}

# --- WEBSOCKET ENDPOINT ---

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    # Убираем жесткую проверку на pair_id, чтобы юзер мог ждать подключения
    user_ref = db.collection('users').document(client_id)
    user_doc = user_ref.get()
    
    # Если юзера нет в базе вообще - закрываем
    if not user_doc.exists:
        await websocket.close(code=1008)
        return

    # Подключаем либо к персональной комнате (client_id), либо к паре
    user_data = user_doc.to_dict()
    channel_id = user_data.get("pair_id") or client_id 
    
    await manager.connect(websocket, channel_id)
    print(f"🔌 Клиент {client_id} подключен к каналу {channel_id}")
    
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, channel_id)