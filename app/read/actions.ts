'use server';

import { getAuthContext } from '@/lib/auth/roles';

export async function saveMangaProgress(chapterId: number, seriesId: number, pageNumber: number) {
  if (!Number.isSafeInteger(chapterId) || chapterId <= 0 ||
      !Number.isSafeInteger(seriesId) || seriesId <= 0 ||
      !Number.isSafeInteger(pageNumber) || pageNumber <= 0) return { ok: false };

  const { supabase, user, role } = await getAuthContext();
  if (!user || role !== 'customer') return { ok: false };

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

  const { supabase, user, role } = await getAuthContext();
  if (!user || role !== 'customer') return { ok: false };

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

type ReaderPreferencePatch = {
  reader_mode?: 'single' | 'long';
  direction?: 'ltr' | 'rtl';
  font_size?: number;
  theme?: 'paper' | 'sepia' | 'night';
};

export async function saveReaderPreferences(preferences: ReaderPreferencePatch) {
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) return { ok: false };

  const update: ReaderPreferencePatch = {};
  if (preferences.reader_mode !== undefined) {
    if (!['single', 'long'].includes(preferences.reader_mode)) return { ok: false };
    update.reader_mode = preferences.reader_mode;
  }
  if (preferences.direction !== undefined) {
    if (!['ltr', 'rtl'].includes(preferences.direction)) return { ok: false };
    update.direction = preferences.direction;
  }
  if (preferences.font_size !== undefined) {
    if (!Number.isInteger(preferences.font_size) || preferences.font_size < 14 || preferences.font_size > 26) {
      return { ok: false };
    }
    update.font_size = preferences.font_size;
  }
  if (preferences.theme !== undefined) {
    if (!['paper', 'sepia', 'night'].includes(preferences.theme)) return { ok: false };
    update.theme = preferences.theme;
  }
  if (Object.keys(update).length === 0) return { ok: false };

  const { supabase, user, role } = await getAuthContext();
  if (!user || role !== 'customer') return { ok: false };

  const { error } = await supabase.from('user_reader_preferences').upsert({
    user_id: user.id,
    ...update,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });

  return { ok: !error };
}
