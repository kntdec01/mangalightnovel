'use server';

import { createClient } from '@/lib/supabase/server';

export async function saveMangaProgress(chapterId: number, seriesId: number, pageNumber: number) {
  if (!Number.isSafeInteger(chapterId) || chapterId <= 0 ||
      !Number.isSafeInteger(seriesId) || seriesId <= 0 ||
      !Number.isSafeInteger(pageNumber) || pageNumber <= 0) return { ok: false };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase.from('reading_progress').upsert({
    user_id: user.id,
    series_id: seriesId,
    chapter_id: chapterId,
    novel_chapter_id: null,
    page_number: pageNumber,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,series_id' });

  return { ok: !error };
}

export async function saveNovelProgress(novelChapterId: number, seriesId: number) {
  if (!Number.isSafeInteger(novelChapterId) || novelChapterId <= 0 ||
      !Number.isSafeInteger(seriesId) || seriesId <= 0) return { ok: false };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase.from('reading_progress').upsert({
    user_id: user.id,
    series_id: seriesId,
    chapter_id: null,
    novel_chapter_id: novelChapterId,
    page_number: 1,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,series_id' });

  return { ok: !error };
}

export async function saveReaderPreferences(fontSize: number, theme: 'paper' | 'sepia' | 'night') {
  if (!Number.isInteger(fontSize) || fontSize < 14 || fontSize > 26) return { ok: false };
  if (!['paper', 'sepia', 'night'].includes(theme)) return { ok: false };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase.from('user_reader_preferences').upsert({
    user_id: user.id,
    font_size: fontSize,
    theme,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });

  return { ok: !error };
}
