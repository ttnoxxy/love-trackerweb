export type EncryptedPayload = { encrypted: string; iv: string };
export type DecryptFn = (encrypted: EncryptedPayload) => Promise<string | null>;

export function tryParseEncryptedPayload(value: string): EncryptedPayload | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed) as Partial<EncryptedPayload>;
    if (typeof parsed?.encrypted === 'string' && typeof parsed?.iv === 'string') {
      return { encrypted: parsed.encrypted, iv: parsed.iv };
    }
    return null;
  } catch {
    return null;
  }
}

export async function decryptMaybeEncryptedString(
  value: string | undefined,
  decrypt: DecryptFn | null | undefined
): Promise<string | undefined> {
  if (!value || !decrypt) return value;
  const payload = tryParseEncryptedPayload(value);
  if (!payload) return value;
  const decrypted = await decrypt(payload);
  return decrypted ?? value;
}

export async function decryptMemoryFields<T extends { imageUrl?: string; note?: string; noteA?: string; noteB?: string }>(
  memory: T,
  decrypt: DecryptFn
): Promise<T> {
  try {
    const imageUrl = await decryptMaybeEncryptedString(memory.imageUrl, decrypt);
    const note = await decryptMaybeEncryptedString(memory.note, decrypt);
    const noteA = await decryptMaybeEncryptedString(memory.noteA, decrypt);
    const noteB = await decryptMaybeEncryptedString(memory.noteB, decrypt);
    return { ...memory, imageUrl, note, noteA, noteB } as T;
  } catch {
    return memory;
  }
}

export async function decryptMemories<T extends { imageUrl?: string; note?: string; noteA?: string; noteB?: string }>(
  memories: T[],
  decrypt: DecryptFn
): Promise<T[]> {
  return await Promise.all(memories.map((m) => decryptMemoryFields(m, decrypt)));
}


