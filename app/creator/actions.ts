'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createStorageAdminClient } from '@/lib/supabase/admin';

const clean = (value: FormDataEntryValue | null) => String(value ?? '').trim();
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);

export async function applyAsCreator(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (profile?.role === 'admin') redirect('/admin');
  if (profile?.role !== 'customer' || profile.status !== 'active') {
    redirect('/creator?error=Only+reader+accounts+can+apply+to+become+a+creator.');
  }

  const pen_name = clean(formData.get('pen_name'));
  const biography = clean(formData.get('biography'));
  const portfolio_url = clean(formData.get('portfolio_url'));
  if (pen_name.length < 2) redirect('/creator?error=Enter+a+pen+name.');

  const { data: existing } = await supabase
    .from('author_applications')
    .select('id,status')
    .eq('user_id', user.id)
    .in('status', ['pending', 'approved'])
    .maybeSingle();
  if (existing?.status === 'approved') redirect('/creator?message=Your+creator+account+is+already+approved.');
  if (existing?.status === 'pending') redirect('/creator?message=Your+application+is+already+under+review.');

  const { error } = await supabase
    .from('author_applications')
    .insert({ user_id: user.id, pen_name, biography, portfolio_url: portfolio_url || null });
  if (error) redirect('/creator?error=' + encodeURIComponent(error.message));
  revalidatePath('/creator');
  redirect('/creator?message=Your+creator+application+was+submitted.');
}

async function requireApprovedCreator() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (profile?.role === 'admin' && profile.status === 'active') {
    redirect('/admin');
  }
  if (!profile || profile.role !== 'author' || profile.status !== 'active') {
    redirect('/creator?error=Your+creator+application+must+be+approved+first.');
  }
  return { supabase, user };
}

export async function createSeries(formData: FormData) {
  const { supabase, user } = await requireApprovedCreator();

  const title = clean(formData.get('title'));
  const synopsis = clean(formData.get('synopsis'));
  const genre = clean(formData.get('genre'));
  const series_type = clean(formData.get('series_type')) === 'light_novel' ? 'light_novel' : 'manga';
  if (title.length < 2) redirect('/creator?error=Series+title+is+required.');

  let coverPath: string | null = null;
  const coverFile = formData.get('cover');
  if (coverFile instanceof File && coverFile.size > 0) {
    const adminStorage = createStorageAdminClient();
    if (adminStorage && coverFile.size <= 12 * 1024 * 1024) {
      const ext = (coverFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = `series/${user.id}/${crypto.randomUUID()}.${ext}`;
      const buffer = new Uint8Array(await coverFile.arrayBuffer());
      const { error: uploadError } = await adminStorage.storage
        .from('loxada-covers')
        .upload(path, buffer, { contentType: coverFile.type || 'image/jpeg', upsert: false });
      if (!uploadError) coverPath = path;
    }
  }

  const baseSlug = slugify(title);
  const slug = baseSlug ? `${baseSlug}-${crypto.randomUUID().slice(0, 8)}` : crypto.randomUUID();
  const { error } = await supabase.from('manga_series').insert({
    creator_id: user.id,
    title,
    slug,
    synopsis,
    genre,
    cover_path: coverPath,
    series_type,
    publication_status: 'draft',
  });
  if (error) redirect('/creator?error=' + encodeURIComponent(error.message));
  revalidatePath('/creator');
  redirect('/creator?message=Draft+series+created.');
}

export async function submitSeriesForReview(formData: FormData) {
  const { supabase, user } = await requireApprovedCreator();
  const seriesId = Number(formData.get('series_id'));
  if (!Number.isSafeInteger(seriesId) || seriesId <= 0) redirect('/creator?error=Invalid+series.');

  const { error } = await supabase
    .from('manga_series')
    .update({ publication_status: 'pending', updated_at: new Date().toISOString() })
    .eq('id', seriesId)
    .eq('creator_id', user.id)
    .in('publication_status', ['draft', 'rejected']);

  if (error) redirect('/creator?error=' + encodeURIComponent(error.message));
  revalidatePath('/creator');
  revalidatePath('/admin/series');
  redirect('/creator?message=Series+submitted+for+moderation.');
}

export async function createMangaChapter(formData: FormData) {
  const { supabase, user } = await requireApprovedCreator();
  const seriesId = Number(formData.get('series_id'));
  const chapterNumber = Number(formData.get('chapter_number'));
  const title = clean(formData.get('title'));
  const accessType = clean(formData.get('access_type')) === 'paid' ? 'paid' : 'free';
  const files = formData.getAll('pages').filter((f): f is File => f instanceof File && f.size > 0);

  if (!Number.isSafeInteger(seriesId) || !Number.isFinite(chapterNumber) || chapterNumber < 0 || !files.length) {
    redirect('/creator?error=Select+a+series,+chapter+number,+and+at+least+one+page+image.');
  }

  const adminStorage = createStorageAdminClient();
  if (!adminStorage) {
    redirect('/creator?error=Storage+upload+requires+SUPABASE_SECRET_KEY+on+the+server.');
  }

  const { data: series } = await supabase
    .from('manga_series')
    .select('id')
    .eq('id', seriesId)
    .eq('creator_id', user.id)
    .maybeSingle();
  if (!series) redirect('/creator?error=Series+not+found.');

  const { data: chapter, error: chapterError } = await supabase
    .from('chapters')
    .insert({
      series_id: seriesId,
      chapter_number: chapterNumber,
      title: title || null,
      access_type: accessType,
      status: 'draft',
    })
    .select('id')
    .single();
  if (chapterError || !chapter) {
    redirect('/creator?error=' + encodeURIComponent(chapterError?.message ?? 'Could not create chapter.'));
  }

  for (let idx = 0; idx < files.length; idx++) {
    const file = files[idx];
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const path = `series-${seriesId}/chapter-${chapter.id}/${String(idx + 1).padStart(3, '0')}-${crypto.randomUUID().slice(0, 6)}.${ext}`;
    const buffer = new Uint8Array(await file.arrayBuffer());
    const { error: uploadErr } = await adminStorage.storage
      .from('loxada-pages')
      .upload(path, buffer, { contentType: file.type || 'image/png', upsert: false });
    if (uploadErr) {
      redirect('/creator?error=' + encodeURIComponent('Failed to upload page image: ' + uploadErr.message));
    }
    const { error: pageErr } = await supabase.from('chapter_pages').insert({
      chapter_id: chapter.id,
      page_number: idx + 1,
      image_path: path,
    });
    if (pageErr) {
      redirect('/creator?error=' + encodeURIComponent('Failed to save chapter page record.'));
    }
  }

  await supabase.from('chapters').update({ status: 'pending' }).eq('id', chapter.id);
  revalidatePath('/creator');
  revalidatePath('/admin/series');
  redirect('/creator?message=Manga+chapter+uploaded+and+submitted+for+review.');
}

export async function createNovelChapter(formData: FormData) {
  const { supabase, user } = await requireApprovedCreator();
  const seriesId = Number(formData.get('series_id'));
  const chapterNumber = Number(formData.get('chapter_number'));
  const title = clean(formData.get('title'));
  const content = clean(formData.get('content'));
  const accessType = clean(formData.get('access_type')) === 'paid' ? 'paid' : 'free';

  if (!Number.isSafeInteger(seriesId) || !Number.isFinite(chapterNumber) || chapterNumber < 0 || content.length < 20) {
    redirect('/creator?error=Enter+a+valid+chapter+number+and+at+least+20+characters+of+story+text.');
  }

  const { data: series } = await supabase
    .from('manga_series')
    .select('id')
    .eq('id', seriesId)
    .eq('creator_id', user.id)
    .maybeSingle();
  if (!series) redirect('/creator?error=Series+not+found.');

  const { data: chapter, error } = await supabase
    .from('novel_chapters')
    .insert({
      series_id: seriesId,
      chapter_number: chapterNumber,
      title: title || null,
      content,
      access_type: accessType,
      status: 'draft',
    })
    .select('id')
    .single();
  if (error || !chapter) redirect('/creator?error=' + encodeURIComponent(error?.message ?? 'Could not save chapter.'));

  await supabase.from('novel_chapters').update({ status: 'pending' }).eq('id', chapter.id);
  revalidatePath('/creator');
  revalidatePath('/admin/series');
  redirect('/creator?message=Light+novel+chapter+submitted+for+review.');
}
