export const runtimeConfig = {
  appwrite: {
    endpoint: import.meta.env.VITE_APPWRITE_ENDPOINT ?? 'https://cloud.appwrite.io/v1',
    // Defaults keep the app runnable out-of-the-box; override via `.env.local` for your own Appwrite project.
    projectId: import.meta.env.VITE_APPWRITE_PROJECT_ID ?? '6952ef2a0008e43e1ef4',
    databaseId: import.meta.env.VITE_APPWRITE_DATABASE_ID ?? '6952ef770001c0ec13da',
    bucketId: import.meta.env.VITE_APPWRITE_BUCKET_ID ?? '6952ef890005459757ad',
    pairsCollectionId:
      import.meta.env.VITE_APPWRITE_PAIRS_COLLECTION_ID ?? 'pairs',
    memoriesCollectionId:
      import.meta.env.VITE_APPWRITE_MEMORIES_COLLECTION_ID ?? 'memories',
  },
  gemini: {
    apiKey:
      import.meta.env.VITE_GEMINI_API_KEY ??
      // Back-compat for current Vite `define` mapping in `vite.config.ts`
      (process.env.GEMINI_API_KEY as unknown as string | undefined) ??
      (process.env.API_KEY as unknown as string | undefined),
  },
};


