export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  siteUrl: string;
  gscVerification: string;
  ga4MeasurementId: string;
  whatsappNumber: string;
  phoneNumber: string;
}

const rawEnv = import.meta.env;

export const env: AppEnv = {
  supabaseUrl: (rawEnv.VITE_SUPABASE_URL ?? '').trim(),
  supabaseAnonKey: (rawEnv.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  siteUrl: (rawEnv.VITE_SITE_URL ?? 'http://localhost:5173').trim().replace(/\/+$/, ''),
  gscVerification: (rawEnv.VITE_GSC_VERIFICATION ?? '').trim(),
  ga4MeasurementId: (rawEnv.VITE_GA4_MEASUREMENT_ID ?? '').trim(),
  whatsappNumber:
    (rawEnv.VITE_WHATSAPP_NUMBER ?? '916362433534').replace(/\D/g, '') || '916362433534',
  phoneNumber: (rawEnv.VITE_PHONE_NUMBER ?? '+916362433534').trim() || '+916362433534',
};

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
