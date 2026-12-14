export function getSupabasePublicEnv(): { url: string; anonKey: string; isConfigured: boolean } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

  const isConfigured =
    Boolean(url) &&
    !url.includes('your-project-ref') &&
    Boolean(anonKey) &&
    !anonKey.includes('your-supabase-anon-key');

  return { url, anonKey, isConfigured };
}
