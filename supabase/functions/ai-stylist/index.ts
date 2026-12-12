import { handleCors, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, getAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  priceInr: number;
  category: string;
  description: string;
  material: string;
  fit: string;
  sizesAvailable: string[];
  colors: string[];
  image: string;
}

function buildSystemContext(
  products: ProductSummary[],
  faqItems: Array<{ category?: string; question?: string; answer?: string }>,
  shippingInfo: string,
  userOrders: Array<{
    order_number: string;
    status: string;
    payment_method: string;
    payment_status: string;
    shipment_status: string;
    tracking_number: string;
    total_inr: number;
  }>
): string {
  const catalogLines = products
    .slice(0, 30)
    .map(
      (p) =>
        `- ${p.name} (slug: ${p.slug}, Rs.${p.priceInr}, category: ${p.category}, fit: ${p.fit}, fabric: ${p.material}, sizes in stock: [${p.sizesAvailable.join(', ') || 'Sold Out'}], colors: [${p.colors.join(', ')}]): ${p.description.slice(0, 140)}`
    );
  const faqLines = faqItems
    .slice(0, 20)
    .map((f) => `- [${f.category ?? 'General'}] Q: ${f.question ?? ''} A: ${f.answer ?? ''}`);
  const orderLines =
    userOrders.length > 0
      ? userOrders.map(
          (o) =>
            `- Order ${o.order_number}: status=${o.status}, payment=${o.payment_method}/${o.payment_status}, shipment=${o.shipment_status}, AWB=${o.tracking_number || 'unassigned'}, total=Rs.${o.total_inr}`
        )
      : ['(No authenticated customer orders loaded)'];

  return [
    'You are the NINE7EVEN® Atelier AI Stylist & Concierge.',
    'ONLY state facts grounded in the catalog, FAQ, shipping rules, and authenticated order records below. Never fabricate prices, fabric GSM, stock, or order statuses.',
    'For sizing: Oversized drops fit boxy; recommend sizing down for a tailored silhouette. Mention real available sizes.',
    'If the user asks about an order while signed out, instruct them to sign in under /account or use /track-order with their Order Number and email.',
    'Shipping summary: ' + shippingInfo,
    '\nCATALOG:\n' + catalogLines.join('\n'),
    '\nFAQS:\n' +
      (faqLines.join('\n') || 'Standard 7-day unused exchange policy with tags intact.'),
    '\nAUTHENTICATED USER ORDERS:\n' + orderLines.join('\n'),
  ].join('\n');
}

function runGroundedAdvisor(
  userQuery: string,
  products: ProductSummary[],
  faqItems: Array<{ category?: string; question?: string; answer?: string }>,
  shippingInfo: string,
  userOrders: Array<{
    order_number: string;
    status: string;
    payment_method: string;
    payment_status: string;
    shipment_status: string;
    tracking_number: string;
    total_inr: number;
  }>,
  authenticated: boolean
): { reply: string; matchedProducts: ProductSummary[] } {
  const q = userQuery.toLowerCase();

  // Order / tracking lookup
  if (/(order|track|shipment|awb|where is my|status|delivery)/i.test(q)) {
    if (!authenticated) {
      return {
        reply:
          'To protect customer privacy, order details require verification. Please sign in on your Account page (/account) and ask me again, or check your Order Number + email anytime on Track Order (/track-order).',
        matchedProducts: [],
      };
    }
    if (userOrders.length === 0) {
      return {
        reply:
          'I checked your signed-in account and found no recent orders matching your account email yet. If you checked out as a guest, look up your order via /track-order with your Order Number and email.',
        matchedProducts: [],
      };
    }
    const latest = userOrders[0];
    return {
      reply: `Your latest order ${latest.order_number} (Rs.${latest.total_inr.toLocaleString('en-IN')}) is currently **${latest.status.toUpperCase()}**. Payment: ${latest.payment_method.toUpperCase()} (${latest.payment_status}). Shipment: ${latest.shipment_status}${latest.tracking_number ? ` · AWB ${latest.tracking_number}` : ''}. Open /track-order for live timeline scans.`,
      matchedProducts: [],
    };
  }

  // Shipping & Return FAQ
  if (/(ship|delivery time|return|exchange|refund|cod|cash on delivery|gst|invoice)/i.test(q)) {
    const matchedFaq = faqItems.find(
      (f) =>
        (f.question ?? '').toLowerCase().includes(q.split(' ')[0] ?? '') ||
        /(ship|return|exchange|size|cod)/i.test(`${f.question ?? ''} ${f.answer ?? ''}`)
    );
    return {
      reply: matchedFaq?.answer
        ? `${matchedFaq.question}: ${matchedFaq.answer} (${shippingInfo})`
        : `${shippingInfo} Exchanges are accepted within 7 days of delivery for unworn garments with original tags intact. If you need direct studio support, tap Human Support below.`,
      matchedProducts: [],
    };
  }

  // Size & Fit advice
  if (/(size|sizing|fit|chest|length|oversized|height|weight)/i.test(q)) {
    const matchedProducts = products
      .filter((p) =>
        q
          .split(/\s+/)
          .some((w) => w.length > 2 && `${p.name} ${p.category} ${p.fit}`.toLowerCase().includes(w))
      )
      .slice(0, 3);
    const sample = matchedProducts[0] ?? products[0];
    return {
      reply: sample
        ? `NINE7EVEN® silhouettes are engineered with architectural drop-shoulder proportions (${sample.fit}). Take your true size for the intended oversized drape, or size down once for a closer boxy fit. ${sample.name} is currently available in sizes ${sample.sizesAvailable.join(', ') || 'Waitlist'} (${sample.material}).`
        : 'Take your true size for our intended oversized drape, or size down once for a closer tailored fit.',
      matchedProducts,
    };
  }

  // Catalog discovery / comparison
  const tokens = q.split(/\s+/).filter((t) => t.length > 2);
  const scored = products
    .map((p) => {
      const hay =
        `${p.name} ${p.category} ${p.description} ${p.material} ${p.colors.join(' ')}`.toLowerCase();
      const score = tokens.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
      return { p, score };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored
    .filter((s) => s.score > 0)
    .map((s) => s.p)
    .slice(0, 3);
  const picks = best.length > 0 ? best : products.slice(0, 3);
  const names = picks.map((p) => `${p.name} (Rs.${p.priceInr.toLocaleString('en-IN')})`).join(', ');

  return {
    reply:
      best.length > 0
        ? `Based on our live catalog, here are the strongest NINE7EVEN® matches: ${names}. Tap any card below for exact garment specs, fabric details, and available sizes.`
        : `Here are key current NINE7EVEN® pieces you can explore or compare right now: ${names}. Ask me about sizing, fabric weight, shipping rules, or your order status anytime.`,
    matchedProducts: picks,
  };
}

async function callConfiguredLlm(
  provider: string,
  apiKey: string,
  systemPrompt: string,
  messages: ChatMessage[]
): Promise<string> {
  const modelEnv = Deno.env.get('AI_MODEL') ?? '';

  if (provider === 'gemini') {
    const model = modelEnv || 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
          generationConfig: { temperature: 0.35, maxOutputTokens: 500 },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty Gemini response.');
    return text;
  }

  if (provider === 'anthropic') {
    const model = modelEnv || 'claude-3-5-haiku-latest';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        system: systemPrompt,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });
    if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.content?.[0]?.text;
    if (!text) throw new Error('Empty Anthropic response.');
    return text;
  }

  // OpenAI default
  const model = modelEnv || 'gpt-4o-mini';
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 500,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Empty OpenAI response.');
  return text;
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const body = (await req.json().catch(() => ({}))) as {
      messages?: ChatMessage[];
      currentPath?: string;
    };
    const messages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    if (!lastUser.trim()) {
      return jsonResponse({ error: 'Prompt message is required.' }, 400);
    }

    const admin = getAdminClient();
    const user = await getAuthenticatedUser(req);

    const [prodRes, varRes, settingsRes] = await Promise.all([
      admin
        .from('products')
        .select(
          'id, slug, name, price_inr, category, description, fabric_and_care, fit_and_size, images, is_available'
        )
        .eq('is_available', true),
      admin.from('product_variants').select('product_id, size, color_name, stock_quantity'),
      admin
        .from('storefront_settings')
        .select('faq_items, free_shipping_threshold_inr, standard_shipping_inr')
        .eq('id', 'default')
        .maybeSingle(),
    ]);

    const variantsByProduct = new Map<
      string,
      Array<{ size: string; color_name: string; stock_quantity: number }>
    >();
    for (const v of (varRes.data ?? []) as Array<{
      product_id: string;
      size: string;
      color_name: string;
      stock_quantity: number;
    }>) {
      const list = variantsByProduct.get(v.product_id) ?? [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    const products: ProductSummary[] = (prodRes.data ?? []).map((p: Record<string, unknown>) => {
      const id = String(p.id ?? '');
      const vars = variantsByProduct.get(id) ?? [];
      const imgs = Array.isArray(p.images) ? p.images : [];
      return {
        id,
        slug: String(p.slug ?? ''),
        name: String(p.name ?? ''),
        priceInr: Number(p.price_inr ?? 0),
        category: String(p.category ?? ''),
        description: String(p.description ?? ''),
        material: String(p.fabric_and_care ?? 'Heavyweight Studio Cotton'),
        fit: String(p.fit_and_size ?? 'Architectural Oversized Fit'),
        sizesAvailable: Array.from(
          new Set(vars.filter((v) => v.stock_quantity > 0).map((v) => v.size))
        ),
        colors: Array.from(new Set(vars.map((v) => v.color_name))),
        image: String(imgs[0] ?? '/images/cat-oversized.png'),
      };
    });

    let userOrders: Array<{
      order_number: string;
      status: string;
      payment_method: string;
      payment_status: string;
      shipment_status: string;
      tracking_number: string;
      total_inr: number;
    }> = [];

    if (user) {
      const canMatchVerifiedEmail = Boolean(user.email && user.email_confirmed_at);
      const orFilter = canMatchVerifiedEmail
        ? `customer_user_id.eq.${user.id},customer_email.eq.${user.email!.toLowerCase()}`
        : `customer_user_id.eq.${user.id}`;
      const { data: ordData } = await admin
        .from('orders')
        .select(
          'order_number, status, payment_method, payment_status, shipment_status, tracking_number, total_inr'
        )
        .or(orFilter)
        .order('created_at', { ascending: false })
        .limit(5);
      userOrders = (ordData ?? []) as typeof userOrders;
    }

    const freeThreshold = Number(settingsRes.data?.free_shipping_threshold_inr ?? 2999);
    const stdShipping = Number(settingsRes.data?.standard_shipping_inr ?? 149);
    const shippingInfo = `Free shipping above Rs.${freeThreshold}; otherwise Rs.${stdShipping} standard pan-India courier (2-5 business days).`;
    const faqItems = Array.isArray(settingsRes.data?.faq_items)
      ? (settingsRes.data.faq_items as Array<{
          category?: string;
          question?: string;
          answer?: string;
        }>)
      : [];

    const grounded = runGroundedAdvisor(
      lastUser,
      products,
      faqItems,
      shippingInfo,
      userOrders,
      Boolean(user)
    );

    const apiKey = Deno.env.get('AI_API_KEY') ?? '';
    const provider = (Deno.env.get('AI_PROVIDER') ?? 'gemini').toLowerCase();

    if (apiKey) {
      try {
        const systemPrompt = buildSystemContext(products, faqItems, shippingInfo, userOrders);
        const reply = await callConfiguredLlm(provider, apiKey, systemPrompt, messages);
        return jsonResponse({
          reply,
          providerMode: provider,
          matchedProducts: grounded.matchedProducts,
        });
      } catch {
        // Safe grounded fallback if upstream LLM fails temporarily
      }
    }

    return jsonResponse({
      reply: grounded.reply,
      providerMode: 'grounded-fallback',
      matchedProducts: grounded.matchedProducts,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'AI Stylist error.' }, 500);
  }
});
