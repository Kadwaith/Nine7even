import { getSupabaseClient } from '@/lib/supabase';

export interface AiStylistMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiRecommendedProduct {
  id: string;
  slug: string;
  name: string;
  priceInr: number;
  category: string;
  fit: string;
  material: string;
  sizesAvailable: string[];
  colors: string[];
  image: string;
}

export interface AiStylistResponse {
  reply: string;
  providerMode: string;
  matchedProducts: AiRecommendedProduct[];
}

export async function askAiStylist(
  messages: AiStylistMessage[],
  currentPath: string
): Promise<AiStylistResponse> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      reply:
        'Live AI Concierge requires a configured Supabase connection. Browse /shop for current pieces, /faq for sizing & care, or /track-order for parcel status.',
      providerMode: 'offline-fallback',
      matchedProducts: [],
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke<AiStylistResponse>('ai-stylist', {
      body: { messages, currentPath },
    });
    if (error) throw error;
    if (data && typeof data.reply === 'string') {
      return {
        reply: data.reply,
        providerMode: data.providerMode ?? 'server',
        matchedProducts: Array.isArray(data.matchedProducts) ? data.matchedProducts : [],
      };
    }
  } catch {
    // Graceful grounded fallback if Edge Function isn't deployed yet
  }

  // Fallback grounded client query via public Supabase tables when Edge Function isn't deployed yet
  const lastQuery =
    [...messages]
      .reverse()
      .find((m) => m.role === 'user')
      ?.content.toLowerCase() ?? '';
  if (/(order|track|awb|shipment|where is my)/i.test(lastQuery)) {
    return {
      reply:
        'For privacy, order details are only loaded server-side for verified sessions. Please open Track Order (/track-order) with your Order Number and checkout email, or sign in under /account.',
      providerMode: 'client-fallback',
      matchedProducts: [],
    };
  }

  return {
    reply:
      'Studio Concierge is currently running in offline catalog mode (Edge Function `ai-stylist` pending deployment). Explore `/shop` to filter by fit and collection, check `/faq` for sizing & 7-day exchanges, or use Direct Support below.',
    providerMode: 'client-fallback',
    matchedProducts: [],
  };
}
