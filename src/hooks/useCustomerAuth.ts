import { useContext } from 'react';
import { CustomerAuthContext, type CustomerAuthContextValue } from '@/context/customerAuthStore';

export function useCustomerAuth(): CustomerAuthContextValue {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error('useCustomerAuth must be used within a CustomerAuthProvider');
  }
  return ctx;
}
