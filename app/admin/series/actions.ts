'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function reviewSeriesAction(decision: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const id = Number(formData.get('id'));
  const note = String(formData.get('review_note') ?? '').trim();

  if (!Number.isSafeInteger(id) || !['published', 'rejected', 'unpublished'].includes(decision)) {
    redirect('/admin/series?error=Invalid+moderation+decision+or+record');
  }

  const { error } = await supabase.rpc('review_series', {
    p_series_id: id,
    p_decision: decision,
    p_review_note: note,
  });
  if (error) redirect('/admin/series?error=' + encodeURIComponent(error.message));

  revalidatePath('/admin/series');
  revalidatePath('/admin/products');
  revalidatePath('/creator');
  revalidatePath('/shop');
  revalidatePath('/series/[slug]', 'page');
  revalidatePath('/manga');
  revalidatePath('/light-novels');
  revalidatePath('/');
  redirect('/admin/series?message=' + encodeURIComponent(`Series marked ${decision}.`));
}

export async function reviewChapterAction(decision: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const kind = String(formData.get('kind') ?? '');
  const id = Number(formData.get('id'));
  const note = String(formData.get('review_note') ?? '').trim();

  if (!['manga', 'light_novel'].includes(kind) || !Number.isSafeInteger(id) || !['published', 'rejected'].includes(decision)) {
    redirect('/admin/series?error=Invalid+moderation+decision+or+record');
  }

  const { error } = await supabase.rpc('review_chapter', {
    p_kind: kind,
    p_chapter_id: id,
    p_decision: decision,
    p_review_note: note,
  });
  if (error) redirect('/admin/series?error=' + encodeURIComponent(error.message));

  revalidatePath('/admin/series');
  revalidatePath('/admin/products');
  revalidatePath('/creator');
  revalidatePath('/shop');
  revalidatePath('/series/[slug]', 'page');
  revalidatePath('/');
  redirect('/admin/series?message=' + encodeURIComponent(`Chapter marked ${decision}.`));
}
