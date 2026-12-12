import type { User } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import type { AddressLabel, CustomerAddress } from '@/types';

export interface CustomerAddressInput {
  label: AddressLabel;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefaultBilling?: boolean;
  isDefaultDelivery?: boolean;
}

interface DbCustomerAddressRow {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  recipient_phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default_billing: boolean;
  is_default_delivery: boolean;
  created_at?: string;
  updated_at?: string;
}

const ALLOWED_LABELS: AddressLabel[] = ['Home', 'Office', 'Family', 'Other'];

function normalizeLabel(raw: unknown): AddressLabel {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return (ALLOWED_LABELS.find((l) => l.toLowerCase() === s.toLowerCase()) ??
    'Home') as AddressLabel;
}

function isTableMissing(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('customer_addresses') ||
    msg.includes('does not exist')
  );
}

function mapDbRow(row: DbCustomerAddressRow): CustomerAddress {
  return {
    id: row.id,
    userId: row.user_id,
    label: normalizeLabel(row.label),
    recipientName: row.recipient_name,
    recipientPhone: row.recipient_phone,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2 ?? '',
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country || 'India',
    isDefaultBilling: Boolean(row.is_default_billing),
    isDefaultDelivery: Boolean(row.is_default_delivery),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readMetadataAddresses(user: User): CustomerAddress[] {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawList = meta.saved_addresses;
  if (Array.isArray(rawList)) {
    return rawList
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => ({
        id: typeof item.id === 'string' && item.id ? item.id : crypto.randomUUID(),
        userId: user.id,
        label: normalizeLabel(item.label),
        recipientName: String(item.recipientName ?? item.fullName ?? ''),
        recipientPhone: String(item.recipientPhone ?? item.phone ?? ''),
        addressLine1: String(item.addressLine1 ?? ''),
        addressLine2: typeof item.addressLine2 === 'string' ? item.addressLine2 : '',
        city: String(item.city ?? ''),
        state: String(item.state ?? ''),
        postalCode: String(item.postalCode ?? ''),
        country: String(item.country ?? 'India') || 'India',
        isDefaultBilling: Boolean(item.isDefaultBilling),
        isDefaultDelivery: Boolean(item.isDefaultDelivery),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : undefined,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
      }))
      .filter((a) => Boolean(a.addressLine1.trim()));
  }

  // Legacy migration aid from older single-profile address metadata without touching Personal Profile
  const legacyLine1 = typeof meta.address_line1 === 'string' ? meta.address_line1.trim() : '';
  if (legacyLine1) {
    return [
      {
        id: 'legacy-primary',
        userId: user.id,
        label: 'Home',
        recipientName:
          (typeof meta.full_name === 'string' ? meta.full_name : '') ||
          (typeof meta.name === 'string' ? meta.name : ''),
        recipientPhone: typeof meta.phone === 'string' ? meta.phone : '',
        addressLine1: legacyLine1,
        addressLine2: typeof meta.address_line2 === 'string' ? meta.address_line2 : '',
        city: typeof meta.city === 'string' ? meta.city : '',
        state: typeof meta.state === 'string' ? meta.state : '',
        postalCode: typeof meta.postal_code === 'string' ? meta.postal_code : '',
        country: typeof meta.country === 'string' && meta.country ? meta.country : 'India',
        isDefaultBilling: true,
        isDefaultDelivery: true,
      },
    ];
  }

  return [];
}

async function saveMetadataAddresses(
  userId: string,
  nextAddresses: CustomerAddress[]
): Promise<CustomerAddress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user || userRes.user.id !== userId) {
    throw new Error('Unauthorized: sign in to manage your saved addresses.');
  }

  const normalized = nextAddresses.map((addr) => ({ ...addr, userId }));
  const { error } = await supabase.auth.updateUser({
    data: { saved_addresses: normalized },
  });
  if (error) throw new Error(error.message);
  return normalized;
}

function sanitizeInput(input: CustomerAddressInput): CustomerAddressInput {
  return {
    label: normalizeLabel(input.label),
    recipientName: input.recipientName.trim(),
    recipientPhone: input.recipientPhone.trim(),
    addressLine1: input.addressLine1.trim(),
    addressLine2: input.addressLine2?.trim() ?? '',
    city: input.city.trim(),
    state: input.state.trim(),
    postalCode: input.postalCode.trim(),
    country: input.country.trim() || 'India',
    isDefaultBilling: Boolean(input.isDefaultBilling),
    isDefaultDelivery: Boolean(input.isDefaultDelivery),
  };
}

const ADDR_TABLE_PENDING_KEY = 'n7_customer_addresses_table_pending';

function isTablePendingCached(): boolean {
  try {
    return window.sessionStorage.getItem(ADDR_TABLE_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

function markTablePendingCached(pending: boolean): void {
  try {
    if (pending) window.sessionStorage.setItem(ADDR_TABLE_PENDING_KEY, '1');
    else window.sessionStorage.removeItem(ADDR_TABLE_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function listCustomerAddresses(user: User | null): Promise<CustomerAddress[]> {
  if (!user) return [];
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  if (isTablePendingCached()) {
    return readMetadataAddresses(user);
  }

  const { data, error } = await supabase
    .from('customer_addresses')
    .select('*')
    .eq('user_id', user.id)
    .order('is_default_delivery', { ascending: false })
    .order('is_default_billing', { ascending: false })
    .order('created_at', { ascending: true });

  if (error) {
    if (isTableMissing(error)) {
      markTablePendingCached(true);
      return readMetadataAddresses(user);
    }
    throw new Error(error.message);
  }

  markTablePendingCached(false);
  const rows = Array.isArray(data) ? (data as DbCustomerAddressRow[]).map(mapDbRow) : [];
  if (rows.length > 0) return rows;
  return readMetadataAddresses(user);
}

export async function createCustomerAddress(
  user: User,
  rawInput: CustomerAddressInput
): Promise<CustomerAddress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const input = sanitizeInput(rawInput);

  const existing = await listCustomerAddresses(user);
  const makeDefaultBilling = Boolean(input.isDefaultBilling || existing.length === 0);
  const makeDefaultDelivery = Boolean(input.isDefaultDelivery || existing.length === 0);

  if (makeDefaultBilling) {
    await supabase
      .from('customer_addresses')
      .update({ is_default_billing: false })
      .eq('user_id', user.id);
  }
  if (makeDefaultDelivery) {
    await supabase
      .from('customer_addresses')
      .update({ is_default_delivery: false })
      .eq('user_id', user.id);
  }

  const { error } = await supabase.from('customer_addresses').insert({
    user_id: user.id,
    label: input.label,
    recipient_name: input.recipientName,
    recipient_phone: input.recipientPhone,
    address_line1: input.addressLine1,
    address_line2: input.addressLine2 || null,
    city: input.city,
    state: input.state,
    postal_code: input.postalCode,
    country: input.country,
    is_default_billing: makeDefaultBilling,
    is_default_delivery: makeDefaultDelivery,
  });

  if (error) {
    if (isTableMissing(error)) {
      const now = new Date().toISOString();
      const base = existing.map((a) => ({
        ...a,
        isDefaultBilling: makeDefaultBilling ? false : a.isDefaultBilling,
        isDefaultDelivery: makeDefaultDelivery ? false : a.isDefaultDelivery,
      }));
      const created: CustomerAddress = {
        id: crypto.randomUUID(),
        userId: user.id,
        label: input.label,
        recipientName: input.recipientName,
        recipientPhone: input.recipientPhone,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        isDefaultBilling: makeDefaultBilling,
        isDefaultDelivery: makeDefaultDelivery,
        createdAt: now,
        updatedAt: now,
      };
      return saveMetadataAddresses(user.id, [...base, created]);
    }
    throw new Error(error.message);
  }

  return listCustomerAddresses(user);
}

export async function updateCustomerAddress(
  user: User,
  addressId: string,
  rawInput: CustomerAddressInput
): Promise<CustomerAddress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');
  const input = sanitizeInput(rawInput);

  if (input.isDefaultBilling) {
    await supabase
      .from('customer_addresses')
      .update({ is_default_billing: false })
      .eq('user_id', user.id)
      .neq('id', addressId);
  }
  if (input.isDefaultDelivery) {
    await supabase
      .from('customer_addresses')
      .update({ is_default_delivery: false })
      .eq('user_id', user.id)
      .neq('id', addressId);
  }

  const { error } = await supabase
    .from('customer_addresses')
    .update({
      label: input.label,
      recipient_name: input.recipientName,
      recipient_phone: input.recipientPhone,
      address_line1: input.addressLine1,
      address_line2: input.addressLine2 || null,
      city: input.city,
      state: input.state,
      postal_code: input.postalCode,
      country: input.country,
      is_default_billing: Boolean(input.isDefaultBilling),
      is_default_delivery: Boolean(input.isDefaultDelivery),
    })
    .eq('id', addressId)
    .eq('user_id', user.id);

  if (error) {
    if (isTableMissing(error)) {
      const existing = readMetadataAddresses(user);
      const now = new Date().toISOString();
      const updated = existing.map((a) => {
        if (a.id !== addressId) {
          return {
            ...a,
            isDefaultBilling: input.isDefaultBilling ? false : a.isDefaultBilling,
            isDefaultDelivery: input.isDefaultDelivery ? false : a.isDefaultDelivery,
          };
        }
        return {
          ...a,
          label: input.label,
          recipientName: input.recipientName,
          recipientPhone: input.recipientPhone,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          country: input.country,
          isDefaultBilling: Boolean(input.isDefaultBilling),
          isDefaultDelivery: Boolean(input.isDefaultDelivery),
          updatedAt: now,
        };
      });
      return saveMetadataAddresses(user.id, updated);
    }
    throw new Error(error.message);
  }

  return listCustomerAddresses(user);
}

export async function deleteCustomerAddress(
  user: User,
  addressId: string
): Promise<CustomerAddress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase
    .from('customer_addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', user.id);

  if (error) {
    if (isTableMissing(error)) {
      const existing = readMetadataAddresses(user).filter((a) => a.id !== addressId);
      return saveMetadataAddresses(user.id, existing);
    }
    throw new Error(error.message);
  }

  return listCustomerAddresses(user);
}

export async function setDefaultCustomerAddress(
  user: User,
  addressId: string,
  kind: 'billing' | 'delivery'
): Promise<CustomerAddress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const col = kind === 'billing' ? 'is_default_billing' : 'is_default_delivery';
  const { error: clearErr } = await supabase
    .from('customer_addresses')
    .update({ [col]: false })
    .eq('user_id', user.id);

  if (clearErr) {
    if (isTableMissing(clearErr)) {
      const existing = readMetadataAddresses(user).map((a) => ({
        ...a,
        isDefaultBilling: kind === 'billing' ? a.id === addressId : a.isDefaultBilling,
        isDefaultDelivery: kind === 'delivery' ? a.id === addressId : a.isDefaultDelivery,
      }));
      return saveMetadataAddresses(user.id, existing);
    }
    throw new Error(clearErr.message);
  }

  const { error: setErr } = await supabase
    .from('customer_addresses')
    .update({ [col]: true })
    .eq('id', addressId)
    .eq('user_id', user.id);

  if (setErr) throw new Error(setErr.message);
  return listCustomerAddresses(user);
}
