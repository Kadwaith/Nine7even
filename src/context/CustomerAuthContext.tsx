import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  type AppUserRole,
  CustomerAuthContext,
  type CustomerAuthContextValue,
  type CustomerProfileData,
} from '@/context/customerAuthStore';
import { getSupabaseClient } from '@/lib/supabase';
import {
  type CustomerAddressInput,
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  setDefaultCustomerAddress,
  updateCustomerAddress,
} from '@/services/addressService';
import { ensureCommunityProfileForUser } from '@/services/communityService';
import type { CommunityProfile, CustomerAddress } from '@/types';
import { OAUTH_RETURN_KEY, formatAuthErrorMessage } from '@/utils/authErrors';

function extractProfile(user: User | null): CustomerProfileData | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (key: string, fallback = '') =>
    typeof meta[key] === 'string' ? (meta[key] as string) : fallback;

  return {
    email: user.email ?? '',
    fullName: str('full_name') || str('name'),
    phone: str('phone'),
    addressLine1: str('address_line1'),
    addressLine2: str('address_line2'),
    city: str('city'),
    state: str('state'),
    postalCode: str('postal_code'),
    country: str('country', 'India'),
  };
}

async function resolveUserRoles(currentUser: User | null): Promise<{
  communityProfile: CommunityProfile | null;
  isAdmin: boolean;
  isFinanceAdmin: boolean;
}> {
  const supabase = getSupabaseClient();
  if (!supabase || !currentUser) {
    return { communityProfile: null, isAdmin: false, isFinanceAdmin: false };
  }

  const meta = (currentUser.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
        ? meta.name
        : undefined;
  const avatarUrl =
    typeof meta.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta.picture === 'string'
        ? meta.picture
        : undefined;

  const [communityProfile, adminRes, financeRes, superRes] = await Promise.all([
    ensureCommunityProfileForUser({
      userId: currentUser.id,
      email: currentUser.email ?? '',
      fullName,
      avatarUrl,
    }),
    supabase.from('admin_users').select('user_id').eq('user_id', currentUser.id).maybeSingle(),
    supabase.from('finance_admins').select('user_id').eq('user_id', currentUser.id).maybeSingle(),
    supabase.from('super_admins').select('user_id').eq('user_id', currentUser.id).maybeSingle(),
  ]);

  const isSuper = Boolean(!superRes.error && superRes.data?.user_id);
  return {
    communityProfile,
    isAdmin: isSuper || Boolean(!adminRes.error && adminRes.data?.user_id),
    isFinanceAdmin: isSuper || Boolean(!financeRes.error && financeRes.data?.user_id),
  };
}

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [communityProfile, setCommunityProfile] = useState<CommunityProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isFinanceAdmin, setIsFinanceAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(() => Boolean(getSupabaseClient()));

  const syncAddresses = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setAddresses([]);
      return;
    }
    setAddressesLoading(true);
    try {
      const list = await listCustomerAddresses(nextUser);
      setAddresses(list);
    } catch {
      setAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  const syncRoles = useCallback(async (nextUser: User | null) => {
    const resolved = await resolveUserRoles(nextUser);
    setCommunityProfile(resolved.communityProfile);
    setIsAdmin(resolved.isAdmin);
    setIsFinanceAdmin(resolved.isFinanceAdmin);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    void supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!active) return;
        const currentUser = data.user ?? null;
        setUser(currentUser);
        await Promise.all([syncRoles(currentUser), syncAddresses(currentUser)]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      void Promise.all([syncRoles(currentUser), syncAddresses(currentUser)]).finally(() => {
        if (active) setIsLoading(false);
      });
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [syncRoles, syncAddresses]);

  const signIn = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(formatAuthErrorMessage(error));
    setUser(data.user ?? null);
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: fullName?.trim() ? { data: { full_name: fullName.trim() } } : undefined,
    });
    if (error) throw new Error(formatAuthErrorMessage(error));
    if (data.session?.user) {
      setUser(data.session.user);
      return { needsConfirmation: false };
    }
    return { needsConfirmation: true };
  }, []);

  const signInWithGoogle = useCallback(async (returnTo?: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured.');
    try {
      const target = returnTo || window.location.pathname || '/account';
      window.sessionStorage.setItem(OAUTH_RETURN_KEY, target);
    } catch {
      // Ignore sessionStorage errors
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
    if (error) throw new Error(formatAuthErrorMessage(error));
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setAddresses([]);
    setCommunityProfile(null);
    setIsAdmin(false);
    setIsFinanceAdmin(false);
  }, []);

  const savePersonalProfile = useCallback(async (input: { fullName: string; phone: string }) => {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.updateUser({
      data: {
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
      },
    });
    if (error) throw new Error(error.message);
    setUser(data.user ?? null);
  }, []);

  const saveProfile = useCallback(async (input: Omit<CustomerProfileData, 'email'>) => {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.updateUser({
      data: {
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
        address_line1: input.addressLine1.trim(),
        address_line2: input.addressLine2.trim(),
        city: input.city.trim(),
        state: input.state.trim(),
        postal_code: input.postalCode.trim(),
        country: input.country.trim() || 'India',
      },
    });
    if (error) throw new Error(error.message);
    setUser(data.user ?? null);
  }, []);

  const addAddress = useCallback(
    async (input: CustomerAddressInput) => {
      if (!user) throw new Error('Sign in to save addresses.');
      const next = await createCustomerAddress(user, input);
      setAddresses(next);
      return next;
    },
    [user]
  );

  const editAddress = useCallback(
    async (id: string, input: CustomerAddressInput) => {
      if (!user) throw new Error('Sign in to update addresses.');
      const next = await updateCustomerAddress(user, id, input);
      setAddresses(next);
      return next;
    },
    [user]
  );

  const removeAddress = useCallback(
    async (id: string) => {
      if (!user) throw new Error('Sign in to delete addresses.');
      const next = await deleteCustomerAddress(user, id);
      setAddresses(next);
      return next;
    },
    [user]
  );

  const markDefaultAddress = useCallback(
    async (id: string, kind: 'billing' | 'delivery') => {
      if (!user) throw new Error('Sign in to update default address.');
      const next = await setDefaultCustomerAddress(user, id, kind);
      setAddresses(next);
      return next;
    },
    [user]
  );

  const refreshAddresses = useCallback(async () => {
    await syncAddresses(user);
  }, [user, syncAddresses]);

  const refreshCommunityProfile = useCallback(async () => {
    await syncRoles(user);
  }, [user, syncRoles]);

  const profile = useMemo(() => extractProfile(user), [user]);
  const role: AppUserRole = !user
    ? 'guest'
    : isAdmin
      ? 'admin'
      : communityProfile?.role === 'creator'
        ? 'creator'
        : 'customer';

  const value = useMemo<CustomerAuthContextValue>(
    () => ({
      user,
      profile,
      addresses,
      addressesLoading,
      communityProfile,
      role,
      isAdmin,
      isFinanceAdmin,
      isLoading,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      savePersonalProfile,
      saveProfile,
      addAddress,
      editAddress,
      removeAddress,
      markDefaultAddress,
      refreshAddresses,
      refreshCommunityProfile,
    }),
    [
      user,
      profile,
      addresses,
      addressesLoading,
      communityProfile,
      role,
      isAdmin,
      isFinanceAdmin,
      isLoading,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      savePersonalProfile,
      saveProfile,
      addAddress,
      editAddress,
      removeAddress,
      markDefaultAddress,
      refreshAddresses,
      refreshCommunityProfile,
    ]
  );

  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}
