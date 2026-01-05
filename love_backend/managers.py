# managers.py
from fastapi import WebSocket
from typing import List, Dict

class ConnectionManager:
    """
    Менеджер для управления активными WebSocket соединениями.
    Хранит соединения, сгруппированные по pair_id.
    """
    def __init__(self):
        # Словарь: pair_id -> Список активных сокетов
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, pair_id: str):
        await websocket.accept()
        if pair_id not in self.active_connections:
            self.active_connections[pair_id] = []
        self.active_connections[pair_id].append(websocket)
        print(f"🔌 Клиент подключился к паре {pair_id}")

    def disconnect(self, websocket: WebSocket, pair_id: str):
        if pair_id in self.active_connections:
            if websocket in self.active_connections[pair_id]:
                self.active_connections[pair_id].remove(websocket)
                if not self.active_connections[pair_id]:
                    del self.active_connections[pair_id]
            print(f"🔌 Клиент отключился от пары {pair_id}")

    async def broadcast(self, pair_id: str, message: dict):
        """Отправляет сообщение всем участникам конкретной пары"""
        if pair_id in self.active_connections:
            for connection in self.active_connections[pair_id]:
                try:
                    await connection.send_json(message)
                except Exception as e:
                    print(f"Ошибка отправки WS сообщения: {e}")

manager = ConnectionManager()