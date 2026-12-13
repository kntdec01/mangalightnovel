import type { SupabaseClient } from '@supabase/supabase-js';

export function formatPHP(amount: number) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function resolveCoverUrl(supabase: SupabaseClient, coverPath: string | null | undefined): string | null {
  if (!coverPath) return null;
  if (/^https?:\/\//i.test(coverPath)) return coverPath;
  const normalized = coverPath.replace(/^loxada-covers\//, '').replace(/^\/+/, '');
  return supabase.storage.from('loxada-covers').getPublicUrl(normalized).data.publicUrl;
}
