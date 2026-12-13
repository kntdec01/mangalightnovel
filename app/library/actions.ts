'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function unfollowSeries(formData: FormData) {
  const seriesId = Number(formData.get('series_id'));
  if (!Number.isSafeInteger(seriesId) || seriesId <= 0) redirect('/library');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { error } = await supabase.from('series_follows')
    .delete().eq('series_id', seriesId).eq('user_id', user.id);
  if (error) redirect('/library?error=' + encodeURIComponent('Unable to update your library. Please try again.'));
  revalidatePath('/library');
  redirect('/library');
}
