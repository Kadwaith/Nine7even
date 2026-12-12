import {
  Check,
  Heart,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { Badge } from '@/components/common/Badge';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import type { CustomerProfileData } from '@/context/customerAuthStore';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { useWishlist } from '@/hooks/useWishlist';
import type { CustomerAddressInput } from '@/services/addressService';
import { listLocalOrders } from '@/services/orderService';
import type { AddressLabel, CustomerAddress } from '@/types';
import { formatCurrencyInr } from '@/utils/format';

const ADDRESS_LABELS: AddressLabel[] = ['Home', 'Office', 'Family', 'Other'];

const EMPTY_ADDRESS_FORM: CustomerAddressInput = {
  label: 'Home',
  recipientName: '',
  recipientPhone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  isDefaultBilling: false,
  isDefaultDelivery: false,
};

export function AccountPage() {
  const {
    user,
    profile,
    addresses,
    addressesLoading,
    role,
    communityProfile,
    isLoading,
    signIn,
    signUp,
    signOut,
    savePersonalProfile,
    addAddress,
    editAddress,
    removeAddress,
    markDefaultAddress,
  } = useCustomerAuth();
  const { wishlistCount } = useWishlist();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const recentOrders = useMemo(() => {
    const all = listLocalOrders();
    if (!profile?.email) return all.slice(0, 5);
    const matching = all.filter(
      (o) => o.customer.email.toLowerCase() === profile.email.toLowerCase()
    );
    return (matching.length > 0 ? matching : all).slice(0, 5);
  }, [profile]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (mode === 'signin') {
        await signIn(email, password);
        setPassword('');
      } else {
        const res = await signUp(email, password, fullName);
        setPassword('');
        if (res.needsConfirmation) {
          setAuthNotice(
            'Account created! Please check your email inbox to confirm your account, then sign in.'
          );
          setMode('signin');
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-360 px-6 pt-8 pb-20 lg:px-16 lg:pt-10 lg:pb-24">
      <SeoHead
        title="Member Account"
        description="Manage your NINE7EVEN® personal profile, saved billing & delivery addresses, wishlist, and recent orders."
        canonicalPath="/account"
        noIndex
      />

      <Breadcrumb items={[{ label: 'HOME', to: '/' }, { label: 'ACCOUNT' }]} />

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4 border-b border-brand-border pb-6">
        <div>
          <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black lg:text-[40px]">
            MEMBER ACCOUNT
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            {user
              ? `Signed in as ${profile?.email ?? user.email}`
              : 'Sign in or register for saved addresses, faster checkout, and community access.'}
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="dark">{role}</Badge>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <p className="py-12 text-sm text-brand-muted">Checking account session...</p>
      ) : !user || !profile ? (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[480px_1fr]">
          <form
            onSubmit={handleAuthSubmit}
            className="space-y-4 border border-brand-black bg-brand-white p-6 sm:p-8"
          >
            <div className="flex gap-2 border-b border-brand-border pb-4">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setAuthError(null);
                }}
                className={`font-display flex-1 cursor-pointer rounded-xs py-2 text-xs font-bold uppercase transition-colors ${
                  mode === 'signin'
                    ? 'bg-brand-black text-brand-white'
                    : 'bg-brand-surface text-brand-black hover:bg-brand-offwhite'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setAuthError(null);
                }}
                className={`font-display flex-1 cursor-pointer rounded-xs py-2 text-xs font-bold uppercase transition-colors ${
                  mode === 'signup'
                    ? 'bg-brand-black text-brand-white'
                    : 'bg-brand-surface text-brand-black hover:bg-brand-offwhite'
                }`}
              >
                Create Account
              </button>
            </div>

            {authError && (
              <div role="alert" className="border border-brand-black bg-brand-surface p-3 text-xs">
                {authError}
              </div>
            )}
            <GoogleSignInButton returnTo="/account" onError={(msg) => setAuthError(msg)} />
            <div className="flex items-center gap-3 text-[11px] uppercase text-brand-grey">
              <span className="h-px flex-1 bg-brand-border" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-brand-border" />
            </div>
            {authNotice && (
              <div
                role="status"
                className="border border-brand-black bg-brand-offwhite p-3 text-xs"
              >
                {authNotice}
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="font-display mb-1 block text-xs font-bold uppercase"
                >
                  Full Name
                </label>
                <input
                  id="auth-full-name"
                  name="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Email Address *
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Password *
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <Button type="submit" variant="primary" disabled={authBusy} className="w-full">
              {authBusy
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In to Account'
                  : 'Create NINE7EVEN Account'}
            </Button>
          </form>

          <div className="space-y-4 border border-brand-border bg-brand-surface p-6 sm:p-8">
            <User className="h-6 w-6 text-brand-black" aria-hidden="true" />
            <h2 className="font-display text-lg font-black uppercase text-brand-black">
              Why Join NINE7EVEN®?
            </h2>
            <ul className="space-y-2.5 text-sm text-brand-muted">
              <li>
                • Save multiple home, office, or family recipient addresses for faster checkout.
              </li>
              <li>• Keep billing details separate from gift delivery destinations.</li>
              <li>• Share brand testimonials in the homepage Community Voice section.</li>
            </ul>
            <p className="pt-2 text-xs text-brand-grey">
              Prefer guest checkout? You can always check out directly from your bag without
              creating an account.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="space-y-8">
            {/* A. Personal Profile */}
            <PersonalProfileCard key={user.id} profile={profile} onSave={savePersonalProfile} />

            {/* B. My Address Book */}
            <AddressBookSection
              addresses={addresses}
              loading={addressesLoading}
              defaultRecipientName={profile.fullName}
              defaultRecipientPhone={profile.phone}
              onAdd={addAddress}
              onEdit={editAddress}
              onDelete={removeAddress}
              onSetDefault={markDefaultAddress}
            />
          </div>

          <div className="space-y-6">
            <div className="space-y-3 border border-brand-black bg-brand-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-extrabold uppercase text-brand-black">
                  NINE7EVEN Collective
                </h2>
                <Sparkles className="h-4 w-4 text-brand-black" aria-hidden="true" />
              </div>
              <p className="text-xs text-brand-muted">
                {communityProfile
                  ? `Handle: @${communityProfile.handle} · Role: ${role.toUpperCase()}`
                  : 'Explore creators, share community stories, or apply as a designer.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/collective"
                  className="font-display inline-flex h-9 items-center rounded-xs border border-brand-black px-3.5 text-[11px] font-bold uppercase text-brand-black hover:bg-brand-offwhite"
                >
                  Open Collective
                </Link>
                <Link
                  to="/collective/creator"
                  className="font-display inline-flex h-9 items-center rounded-xs bg-brand-black px-3.5 text-[11px] font-bold uppercase text-brand-white hover:bg-brand-charcoal"
                >
                  Creator Portal
                </Link>
              </div>
            </div>

            <div className="space-y-3 border border-brand-border bg-brand-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-extrabold uppercase text-brand-black">
                  Saved Wishlist
                </h2>
                <Heart className="h-4 w-4 text-brand-black" aria-hidden="true" />
              </div>
              <p className="text-xs text-brand-muted">
                You currently have {wishlistCount} shortlisted{' '}
                {wishlistCount === 1 ? 'piece' : 'pieces'}.
              </p>
              <Link
                to="/wishlist"
                className="font-display inline-flex h-10 items-center rounded-xs border border-brand-black bg-brand-white px-4 text-xs font-bold uppercase text-brand-black transition-colors hover:bg-brand-offwhite"
              >
                Open Wishlist
              </Link>
            </div>

            <div className="space-y-3 border border-brand-border bg-brand-white p-6">
              <div className="flex items-center justify-between border-b border-brand-border pb-3">
                <h2 className="font-display text-sm font-extrabold uppercase text-brand-black">
                  Recent Browser Orders
                </h2>
                <Package className="h-4 w-4 text-brand-black" aria-hidden="true" />
              </div>

              {recentOrders.length === 0 ? (
                <p className="text-xs text-brand-muted">
                  No orders placed from this browser yet. You can also track any order on the{' '}
                  <Link to="/track-order" className="font-medium text-brand-black underline">
                    Track Order
                  </Link>{' '}
                  page.
                </p>
              ) : (
                <ul className="divide-y divide-brand-border text-xs">
                  {recentOrders.map((order) => (
                    <li key={order.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-display font-bold text-brand-black">
                          {order.orderNumber}
                        </p>
                        <p className="text-brand-muted">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                          {order.giftWrap ? ' · Gift Wrapped' : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge tone="muted">{order.status}</Badge>
                        <p className="font-display mt-1 font-bold text-brand-black">
                          {formatCurrencyInr(order.totalInr)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PersonalProfileCard({
  profile,
  onSave,
}: {
  profile: CustomerProfileData;
  onSave: (data: { fullName: string; phone: string }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    setError(null);
    try {
      await onSave({ fullName, phone });
      setStatus('Personal profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save personal profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 border border-brand-border bg-brand-white p-6"
    >
      <div className="border-b border-brand-border pb-3">
        <p className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase text-brand-muted">
          SECTION A // IDENTITY
        </p>
        <h2 className="font-display mt-1 text-sm font-extrabold uppercase text-brand-black">
          Personal Profile
        </h2>
      </div>

      {status && (
        <div role="status" className="border border-brand-black bg-brand-offwhite p-3 text-xs">
          {status}
        </div>
      )}
      {error && (
        <div role="alert" className="border border-red-300 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-full-name"
            className="font-display mb-1 block text-xs font-bold uppercase"
          >
            Full Name
          </label>
          <input
            id="profile-full-name"
            name="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="profile-phone"
            className="font-display mb-1 block text-xs font-bold uppercase"
          >
            Phone Number
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 9876543210"
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="profile-email"
            className="font-display mb-1 block text-xs font-bold uppercase"
          >
            Email Address
          </label>
          <input
            id="profile-email"
            name="email"
            type="email"
            value={profile.email}
            readOnly
            disabled
            className="w-full cursor-not-allowed rounded-xs border border-brand-border bg-brand-surface px-3 py-2 text-sm text-brand-muted"
          />
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? 'Saving...' : 'Save Personal Profile'}
        </Button>
      </div>
    </form>
  );
}

function AddressBookSection({
  addresses,
  loading,
  defaultRecipientName,
  defaultRecipientPhone,
  onAdd,
  onEdit,
  onDelete,
  onSetDefault,
}: {
  addresses: CustomerAddress[];
  loading: boolean;
  defaultRecipientName: string;
  defaultRecipientPhone: string;
  onAdd: (input: CustomerAddressInput) => Promise<CustomerAddress[]>;
  onEdit: (id: string, input: CustomerAddressInput) => Promise<CustomerAddress[]>;
  onDelete: (id: string) => Promise<CustomerAddress[]>;
  onSetDefault: (id: string, kind: 'billing' | 'delivery') => Promise<CustomerAddress[]>;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CustomerAddressInput>(EMPTY_ADDRESS_FORM);
  const [busy, setBusy] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_ADDRESS_FORM,
      recipientName: defaultRecipientName,
      recipientPhone: defaultRecipientPhone,
      isDefaultBilling: addresses.length === 0,
      isDefaultDelivery: addresses.length === 0,
    });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  };

  const openEdit = (addr: CustomerAddress) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipientName: addr.recipientName,
      recipientPhone: addr.recipientPhone,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 ?? '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country || 'India',
      isDefaultBilling: addr.isDefaultBilling,
      isDefaultDelivery: addr.isDefaultDelivery,
    });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      form.recipientName.trim().length < 2 ||
      form.recipientPhone.trim().length < 7 ||
      form.addressLine1.trim().length < 4 ||
      form.city.trim().length < 2 ||
      form.state.trim().length < 2 ||
      form.postalCode.trim().length < 4
    ) {
      setError('Please complete recipient name, phone, street address, city, state, and PIN code.');
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await onEdit(editingId, form);
        setNotice(`Updated "${form.label}" address.`);
      } else {
        await onAdd(form);
        setNotice(`Saved new "${form.label}" address to your Address Book.`);
      }
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (addr: CustomerAddress) => {
    if (!window.confirm(`Remove "${addr.label}" address for ${addr.recipientName}?`)) return;
    setActionId(addr.id);
    setError(null);
    setNotice(null);
    try {
      await onDelete(addr.id);
      setNotice('Address removed from your Address Book.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete address.');
    } finally {
      setActionId(null);
    }
  };

  const handleSetDefault = async (addrId: string, kind: 'billing' | 'delivery') => {
    setActionId(addrId);
    setError(null);
    setNotice(null);
    try {
      await onSetDefault(addrId, kind);
      setNotice(
        kind === 'billing'
          ? 'Updated default billing address.'
          : 'Updated default delivery address.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update default address.');
    } finally {
      setActionId(null);
    }
  };

  return (
    <section className="space-y-5 border border-brand-border bg-brand-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <p className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase text-brand-muted">
            SECTION B // SAVED DESTINATIONS
          </p>
          <h2 className="font-display mt-1 text-sm font-extrabold uppercase text-brand-black">
            My Address Book ({addresses.length})
          </h2>
          <p className="mt-0.5 text-xs text-brand-muted">
            Save Home, Office, or Family recipient addresses separately from your Personal Profile.
          </p>
        </div>

        <Button type="button" variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add New Address</span>
        </Button>
      </div>

      {notice && (
        <div role="status" className="border border-brand-black bg-brand-offwhite p-3 text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="border border-red-300 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="space-y-4 border border-brand-black bg-brand-offwhite p-5"
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-2">
            <h3 className="font-display text-xs font-extrabold uppercase text-brand-black">
              {editingId ? 'Edit Saved Address' : 'New Saved Address'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="font-display cursor-pointer text-[11px] font-bold uppercase text-brand-muted hover:text-brand-black"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-2">
            <span className="font-display block text-[11px] font-bold uppercase text-brand-black">
              Address Label
            </span>
            <div className="flex flex-wrap gap-2">
              {ADDRESS_LABELS.map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, label: lbl }))}
                  className={`font-display cursor-pointer rounded-xs border px-3 py-1.5 text-[11px] font-bold uppercase transition-colors ${
                    form.label === lbl
                      ? 'border-brand-black bg-brand-black text-brand-white'
                      : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="addr-recipient-name"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Recipient Name *
              </label>
              <input
                id="addr-recipient-name"
                type="text"
                required
                value={form.recipientName}
                onChange={(e) => setForm((p) => ({ ...p, recipientName: e.target.value }))}
                placeholder="Recipient full name"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-recipient-phone"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Recipient Phone *
              </label>
              <input
                id="addr-recipient-phone"
                type="tel"
                required
                value={form.recipientPhone}
                onChange={(e) => setForm((p) => ({ ...p, recipientPhone: e.target.value }))}
                placeholder="+91 9876543210"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="addr-line1"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Address Line 1 *
              </label>
              <input
                id="addr-line1"
                type="text"
                required
                value={form.addressLine1}
                onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))}
                placeholder="House / flat number, building, street"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="addr-line2"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Address Line 2 (Optional)
              </label>
              <input
                id="addr-line2"
                type="text"
                value={form.addressLine2 ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, addressLine2: e.target.value }))}
                placeholder="Landmark, area, floor"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-city"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                City *
              </label>
              <input
                id="addr-city"
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="e.g. Belagavi"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-state"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                State *
              </label>
              <input
                id="addr-state"
                type="text"
                required
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                placeholder="Karnataka"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-postal"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Postal / PIN Code *
              </label>
              <input
                id="addr-postal"
                type="text"
                required
                value={form.postalCode}
                onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                placeholder="590001"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-country"
                className="font-display mb-1 block text-xs font-bold uppercase"
              >
                Country *
              </label>
              <input
                id="addr-country"
                type="text"
                required
                value={form.country}
                onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-brand-black">
              <input
                type="checkbox"
                checked={Boolean(form.isDefaultBilling)}
                onChange={(e) => setForm((p) => ({ ...p, isDefaultBilling: e.target.checked }))}
                className="h-4 w-4 accent-brand-black"
              />
              <span>Set as default billing address</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-brand-black">
              <input
                type="checkbox"
                checked={Boolean(form.isDefaultDelivery)}
                onChange={(e) => setForm((p) => ({ ...p, isDefaultDelivery: e.target.checked }))}
                className="h-4 w-4 accent-brand-black"
              />
              <span>Set as default delivery address</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              {busy ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-brand-muted">Loading saved addresses...</p>
      ) : addresses.length === 0 ? (
        <div className="border border-dashed border-brand-border bg-brand-offwhite p-6 text-center">
          <MapPin className="mx-auto h-5 w-5 text-brand-muted" aria-hidden="true" />
          <p className="mt-2 text-xs font-medium text-brand-black">No saved addresses yet.</p>
          <p className="mt-1 text-xs text-brand-muted">
            Click &ldquo;Add New Address&rdquo; above to save Home, Office, or gift recipient
            destinations.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <article
              key={addr.id}
              className="flex flex-col justify-between gap-4 border border-brand-border bg-brand-offwhite p-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="dark">{addr.label}</Badge>
                  <div className="flex flex-wrap gap-1">
                    {addr.isDefaultBilling && <Badge tone="outline">Default Billing</Badge>}
                    {addr.isDefaultDelivery && <Badge tone="outline">Default Delivery</Badge>}
                  </div>
                </div>

                <div>
                  <p className="font-display text-sm font-bold text-brand-black">
                    {addr.recipientName}
                  </p>
                  <p className="font-mono-tech text-[11px] text-brand-muted">
                    {addr.recipientPhone}
                  </p>
                </div>

                <p className="text-xs leading-relaxed text-brand-charcoal">
                  {addr.addressLine1}
                  {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                  <br />
                  {addr.city}, {addr.state} {addr.postalCode}
                  <br />
                  {addr.country}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-border pt-3 text-[11px]">
                <div className="flex flex-wrap gap-2">
                  {!addr.isDefaultBilling && (
                    <button
                      type="button"
                      disabled={actionId === addr.id}
                      onClick={() => void handleSetDefault(addr.id, 'billing')}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-brand-muted underline underline-offset-4 hover:text-brand-black"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Default Billing</span>
                    </button>
                  )}
                  {!addr.isDefaultDelivery && (
                    <button
                      type="button"
                      disabled={actionId === addr.id}
                      onClick={() => void handleSetDefault(addr.id, 'delivery')}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-brand-muted underline underline-offset-4 hover:text-brand-black"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Default Delivery</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actionId === addr.id}
                    onClick={() => openEdit(addr)}
                    aria-label={`Edit ${addr.label} address`}
                    className="inline-flex cursor-pointer items-center gap-1 font-display font-bold uppercase text-brand-black hover:underline"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionId === addr.id}
                    onClick={() => void handleDelete(addr)}
                    aria-label={`Delete ${addr.label} address`}
                    className="inline-flex cursor-pointer items-center gap-1 font-display font-bold uppercase text-brand-muted hover:text-red-700"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
