import type { Message, Settings } from '../types';
import { extractJsonCandidate, generateText, streamText } from './gemini';
import { hostAsk, inHost, type HostState } from './host';

export interface AiRequest {
  /** Who the model is and how it answers. */
  system: string;
  history?: Message[];
  prompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AiClient {
  /** Answers in text; onText hears the whole answer so far as it streams. */
  ask(request: AiRequest, onText?: (text: string) => void): Promise<string>;
}

/** 들퍼레 takes one text, so the conversation is written out with who said what. */
function transcript({ history = [], prompt }: AiRequest): string {
  if (!history.length) return prompt;
  const lines = history.map((message) => `${message.role === 'user' ? 'LEARNER' : 'YOU'}: ${message.text}`);
  return `Conversation so far:\n${lines.join('\n')}\n\nLEARNER: ${prompt}\n\nReply with only your next line.`;
}

const hostClient: AiClient = {
  ask: async (request, onText) => (await hostAsk(request.system, transcript(request), onText)).replace(/^YOU:\s*/, '').trim(),
};

const geminiClient = (apiKey: string, model: string): AiClient => ({
  async ask({ system, history, prompt, temperature = 0.8, maxTokens = 400 }, onText) {
    const request = { apiKey, model, systemInstruction: system, history, userPrompt: prompt, temperature, maxOutputTokens: maxTokens };
    if (!onText) return generateText(request);
    const text = await streamText(request, onText);
    // An empty stream is a dropped one: ask once more without streaming.
    return text || generateText(request);
  },
});

/** The AI that answers now, or null when the learner has not connected one. */
export function createAiClient(settings: Settings, host: HostState): AiClient | null {
  if (inHost) return host.ready ? hostClient : null;
  const apiKey = settings.apiKey.trim();
  return apiKey ? geminiClient(apiKey, settings.model) : null;
}

/** Asks for JSON and reads it, whatever the model wrapped around it. */
export async function askJson<T>(client: AiClient, prompt: string, maxTokens = 1400): Promise<T> {
  const text = await client.ask({ system: 'Return only valid JSON, with no text around it.', prompt, temperature: 0.2, maxTokens });
  try {
    return JSON.parse(extractJsonCandidate(text)) as T;
  } catch {
    throw new Error('AI의 답을 읽지 못했어요. 다시 시도해 주세요.');
  }
}

/** A provider's raw error, in words a learner can act on. */
export function explainAiError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/API key not valid|API_KEY_INVALID/i.test(message)) return 'Gemini API 키가 올바르지 않아요. 설정에서 다시 확인해 주세요.';
  if (/RESOURCE_EXHAUSTED|quota|\b429\b/i.test(message)) return 'AI 사용 한도에 닿았어요. 잠시 뒤 다시 시도해 주세요.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return '인터넷에 연결하지 못했어요.';
  if (/UNAVAILABLE|overloaded|\b50\d\b/i.test(message)) return 'AI 서버가 바빠요. 잠시 뒤 다시 시도해 주세요.';
  // Raw provider errors are JSON or English; only the app's own Korean messages are shown as they are.
  return /[가-힣]/.test(message) ? message : 'AI가 답하지 못했어요. 다시 시도해 주세요.';
}
