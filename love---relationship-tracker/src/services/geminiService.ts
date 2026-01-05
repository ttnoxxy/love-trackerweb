import { GoogleGenAI } from "@google/genai";
import { Language } from '../types';
import { runtimeConfig } from '../config/runtimeConfig';

const getClient = () => {
  const apiKey = runtimeConfig.gemini.apiKey;
  if (!apiKey) {
    console.warn("Gemini API key is not set. Mocking response.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateLoveNote = async (daysTogether: number, lang: Language): Promise<string> => {
  const client = getClient();
  
  if (!client) {
    return lang === 'ru' 
      ? "Любовь — это мост между двумя сердцами." 
      : "Love is the bridge between two hearts.";
  }

  try {
    const langPrompt = lang === 'ru' ? 'in Russian' : 'in English';
    const prompt = `Write a very short, poetic, and intimate love note (max 2 sentences) ${langPrompt} suitable for a couple who has been together for exactly ${daysTogether} days. The tone should be warm, soft, and romantic. Do not use hashtags.`;

    const response = await client.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });

    return response.text || (lang === 'ru' ? "Каждый момент с тобой — сокровище." : "Every moment with you is a treasure.");
  } catch (error) {
    console.error("Error generating note:", error);
    return lang === 'ru' ? "Каждый момент с тобой — сокровище." : "Every moment with you is a treasure.";
  }
};