'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { enforceReaderRole } from '@/lib/auth/roles';

export async function followSeries(formData: FormData) {
  const seriesId = Number(formData.get('series_id'));
  const slug = String(formData.get('slug') ?? '');
  if (!Number.isSafeInteger(seriesId) || seriesId <= 0 || !/^[a-z0-9-]+$/.test(slug)) redirect('/manga');
  const { supabase, user } = await enforceReaderRole({
    requireAuth: true,
    loginMessage: 'Log in to follow this series.',
  });
  if (!user) redirect('/login?message=' + encodeURIComponent('Log in to follow this series.'));
  const { error } = await supabase.from('series_follows')
    .upsert({ user_id: user.id, series_id: seriesId }, { onConflict: 'user_id,series_id', ignoreDuplicates: true });
  if (error) redirect('/series/' + slug + '?error=' + encodeURIComponent('Could not add this series to your library.'));
  revalidatePath('/library');
  revalidatePath('/series/' + slug);
  redirect('/series/' + slug + '?message=' + encodeURIComponent('Added to your library.'));
}
