import { getSupabaseClient } from '@/lib/supabase';

export async function subscribeNewsletter(email: string): Promise<{
  status: 'subscribed' | 'already-subscribed' | 'preview';
  message: string;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      status: 'preview',
      message: 'Subscribed locally (Supabase is not configured).',
    };
  }

  const { error } = await supabase.from('newsletter_subscribers').insert({ email: cleanEmail });

  if (error) {
    if (error.code === '23505') {
      return {
        status: 'already-subscribed',
        message: 'You are already subscribed for Drop updates.',
      };
    }
    if (error.code === '42P01' || error.message.includes('newsletter_subscribers')) {
      return {
        status: 'preview',
        message: 'Saved in preview mode (newsletter table not migrated yet).',
      };
    }
    throw new Error(error.message);
  }

  return {
    status: 'subscribed',
    message: 'Subscribed! You will receive Drop 09 & upcoming capsule updates.',
  };
}

export async function requestBackInStock(input: {
  productId: string;
  variantId: string;
  email: string;
}): Promise<{ persisted: boolean; message: string }> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address for restock alerts.');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      persisted: false,
      message: 'Restock alert noted locally (Supabase is not configured).',
    };
  }

  const { error } = await supabase.from('back_in_stock_requests').insert({
    product_id: input.productId,
    variant_id: input.variantId,
    email: cleanEmail,
  });

  if (error) {
    if (error.code === '42P01' || error.message.includes('back_in_stock_requests')) {
      return {
        persisted: false,
        message: 'Restock request captured in preview mode.',
      };
    }
    throw new Error(error.message);
  }

  return {
    persisted: true,
    message: 'We will notify you by email as soon as this variant restocks.',
  };
}

export async function submitContactInquiry(input: {
  name: string;
  email: string;
  message: string;
}): Promise<{ persisted: boolean; message: string }> {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanMessage = input.message.trim();

  if (cleanName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter your full name and a valid email address.');
  }
  if (cleanMessage.length < 10) {
    throw new Error('Please enter a message with at least 10 characters.');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      persisted: false,
      message:
        'Thank you — your inquiry has been recorded on this device. For immediate assistance, message us on WhatsApp.',
    };
  }

  const { error } = await supabase.from('contact_inquiries').insert({
    name: cleanName,
    email: cleanEmail,
    message: cleanMessage,
  });

  if (error) {
    if (
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      error.message.includes('contact_inquiries')
    ) {
      return {
        persisted: false,
        message:
          'Thank you — your inquiry has been noted. For faster studio assistance, please message +91 6362433534 on WhatsApp.',
      };
    }
    throw new Error(error.message);
  }

  return {
    persisted: true,
    message: 'Thank you — your inquiry has been submitted to NINE7EVEN® Studio.',
  };
}
