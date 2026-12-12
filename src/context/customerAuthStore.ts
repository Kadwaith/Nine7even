import type { User } from '@supabase/supabase-js';
import { createContext } from 'react';
import type { CustomerAddressInput } from '@/services/addressService';
import type { CommunityProfile, CustomerAddress } from '@/types';

export interface CustomerProfileData {
  email: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export type AppUserRole = 'guest' | 'customer' | 'creator' | 'admin';

export interface CustomerAuthContextValue {
  user: User | null;
  profile: CustomerProfileData | null;
  addresses: CustomerAddress[];
  addressesLoading: boolean;
  communityProfile: CommunityProfile | null;
  role: AppUserRole;
  isAdmin: boolean;
  isFinanceAdmin: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    fullName?: string
  ) => Promise<{ needsConfirmation: boolean }>;
  signInWithGoogle: (returnTo?: string) => Promise<void>;
  signOut: () => Promise<void>;
  savePersonalProfile: (data: { fullName: string; phone: string }) => Promise<void>;
  saveProfile: (data: Omit<CustomerProfileData, 'email'>) => Promise<void>;
  addAddress: (input: CustomerAddressInput) => Promise<CustomerAddress[]>;
  editAddress: (id: string, input: CustomerAddressInput) => Promise<CustomerAddress[]>;
  removeAddress: (id: string) => Promise<CustomerAddress[]>;
  markDefaultAddress: (id: string, kind: 'billing' | 'delivery') => Promise<CustomerAddress[]>;
  refreshAddresses: () => Promise<void>;
  refreshCommunityProfile: () => Promise<void>;
}

export const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);
