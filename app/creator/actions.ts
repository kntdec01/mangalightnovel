'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createStorageAdminClient } from '@/lib/supabase/admin';

const clean = (value: FormDataEntryValue | null) => String(value ?? '').trim();
const maxMangaPages = 100;
const maxMangaPageSize = 8 * 1024 * 1024;
const maxMangaUploadSize = 400 * 1024 * 1024;
const acceptedMangaImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const mangaImageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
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
    if (!adminStorage || !acceptedMangaImageTypes.has(coverFile.type) || coverFile.size > 1024 * 1024) redirect('/creator?error=Use+a+JPG+PNG+or+WebP+cover+up+to+1+MB.');
    if (adminStorage) {
      const ext = (coverFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = `series/${user.id}/${crypto.randomUUID()}.${ext}`;
      const buffer = new Uint8Array(await coverFile.arrayBuffer());
      const { error: uploadError } = await adminStorage.storage
        .from('loxada-covers')
        .upload(path, buffer, { contentType: coverFile.type || 'image/jpeg', upsert: false });
      if (uploadError) redirect('/creator?error='+encodeURIComponent(uploadError.message)); coverPath = path;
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

  const {data:series}=await supabase.from('manga_series').select('id,series_type,publication_status').eq('id',seriesId).eq('creator_id',user.id).single();
  if(!series) redirect('/creator?error=Series+not+found.');
  if(series.series_type==='light_novel'){
    const {data,error}=await supabase.from('manga_series').update({publication_status:'pending',updated_at:new Date().toISOString()}).eq('id',seriesId).eq('creator_id',user.id).in('publication_status',['draft','rejected']).select('id').single();
    if(error||!data)redirect('/creator?error=Could+not+submit+novel.');
  }else{
    const {error}=await supabase.rpc('publish_complete_manga',{p_series_id:seriesId});
    if(error)redirect('/creator?error='+encodeURIComponent(error.message));
  }
  revalidatePath('/creator');revalidatePath('/manga');revalidatePath('/admin/series');
  redirect('/creator?message='+encodeURIComponent(series.series_type==='manga'?'Manga published.':'Light novel submitted for review.'));
}

type MangaPageUploadPlan = {
  pageNumber: number;
  path: string;
  token: string;
  contentType: string;
};

type MangaUploadPageMetadata = {
  name: string;
  type: string;
  size: number;
};

export async function prepareMangaChapterUpload(input: {
  seriesId: number;
  chapterNumber: number;
  title: string;
  accessType: 'free' | 'paid';
  pages: MangaUploadPageMetadata[];
}) {
  const { supabase, user } = await requireApprovedCreator();
  if (
    !input ||
    !Number.isSafeInteger(input.seriesId) ||
    !Number.isFinite(input.chapterNumber) ||
    input.chapterNumber < 0 ||
    typeof input.title !== 'string' ||
    input.title.length > 140 ||
    !['free', 'paid'].includes(input.accessType) ||
    !Array.isArray(input.pages) ||
    input.pages.length < 1 ||
    input.pages.length > maxMangaPages
  ) {
    return { ok: false as const, message: 'Select a series, chapter number, access tier, and 1–100 pages.' };
  }
  if (
    input.pages.some((page) =>
      !page ||
      typeof page.name !== 'string' ||
      !acceptedMangaImageTypes.has(page.type) ||
      !Number.isSafeInteger(page.size) ||
      page.size <= 0 ||
      page.size > maxMangaPageSize
    ) ||
    input.pages.reduce((total, page) => total + page.size, 0) > maxMangaUploadSize
  ) {
    return { ok: false as const, message: 'Use JPG, PNG, or WebP pages up to 8 MB each and 400 MB total.' };
  }

  const adminStorage = createStorageAdminClient();
  if (!adminStorage) {
    return { ok: false as const, message: 'Secure storage uploads are not configured on the server.' };
  }

  const { data: series } = await supabase
    .from('manga_series')
    .select('id')
    .eq('series_type','manga')
    .eq('id', input.seriesId)
    .eq('creator_id', user.id)
    .maybeSingle();
  if (!series) return { ok: false as const, message: 'Series not found.' };

  const { data: chapter, error: chapterError } = await supabase
    .from('chapters')
    .insert({
      series_id: input.seriesId,
      chapter_number: input.chapterNumber,
      title: input.title.trim() || null,
      access_type: input.accessType,
      status: 'draft',
    })
    .select('id')
    .single();
  if (chapterError || !chapter) return { ok: false as const, message: 'Could not create chapter.' };

  const uploads: MangaPageUploadPlan[] = [];
  for (let index = 0; index < input.pages.length; index++) {
    const page = input.pages[index];
    const extension = mangaImageExtensions[page.type];
    const path = `series-${input.seriesId}/chapter-${chapter.id}/${String(index + 1).padStart(3, '0')}-${crypto.randomUUID().slice(0, 6)}.${extension}`;
    const { data, error } = await adminStorage.storage
      .from('loxada-pages')
      .createSignedUploadUrl(path, { upsert: false });
    if (error || !data) {
      return {
        ok: false as const,
        message: 'Could not prepare secure upload URLs. The new chapter is still a draft.',
        chapterId: chapter.id,
      };
    }
    uploads.push({ pageNumber: index + 1, path, token: data.token, contentType: page.type });
  }

  return { ok: true as const, chapterId: chapter.id, uploads };
}

export async function finalizeMangaChapterUpload(
  chapterId: number,
  uploads: Array<{ pageNumber: number; path: string }>,
  publish = false,
) {
  const { supabase, user } = await requireApprovedCreator();
  if (
    !Number.isSafeInteger(chapterId) ||
    chapterId <= 0 ||
    !Array.isArray(uploads) ||
    uploads.length < 1 ||
    uploads.length > maxMangaPages ||
    uploads.some((upload, index) =>
      !upload ||
      upload.pageNumber !== index + 1 ||
      typeof upload.path !== 'string'
    )
  ) {
    return { ok: false as const, message: 'Invalid chapter page upload.' };
  }

  const { data: chapter, error: chapterError } = await supabase
    .from('chapters')
    .select('id,series_id')
    .eq('id', chapterId)
    .eq('status', 'draft')
    .maybeSingle();
  if (chapterError || !chapter) return { ok: false as const, message: 'Draft chapter not found.' };

  const { data: series, error: seriesError } = await supabase
    .from('manga_series')
    .select('id')
    .eq('id', chapter.series_id)
    .eq('creator_id', user.id)
    .maybeSingle();
  if (seriesError || !series) return { ok: false as const, message: 'You cannot update this chapter.' };

  const adminStorage = createStorageAdminClient();
  if (!adminStorage) {
    return { ok: false as const, message: 'Secure storage uploads are not configured on the server.' };
  }

  const folder = `series-${chapter.series_id}/chapter-${chapter.id}`;
  if (uploads.some((upload) => !upload.path.startsWith(`${folder}/`) || upload.path.includes('..'))) {
    return { ok: false as const, message: 'Invalid chapter page path.' };
  }
  const { data: objects, error: listError } = await adminStorage.storage
    .from('loxada-pages')
    .list(folder, { limit: maxMangaPages });
  if (listError) return { ok: false as const, message: 'Could not verify uploaded page images.' };
  const storedPaths = new Set((objects ?? []).map((object) => `${folder}/${object.name}`));
  if (uploads.some((upload) => !storedPaths.has(upload.path))) {
    return { ok: false as const, message: 'Some page images are still missing. Retry the upload.' };
  }

  const { data: existingPages, error: existingPagesError } = await supabase
    .from('chapter_pages')
    .select('page_number,image_path')
    .eq('chapter_id', chapter.id);
  if (existingPagesError) return { ok: false as const, message: 'Could not check existing chapter pages.' };
  const existingByNumber = new Map((existingPages ?? []).map((page) => [page.page_number, page.image_path]));
  if (uploads.some((upload) =>
    existingByNumber.has(upload.pageNumber) && existingByNumber.get(upload.pageNumber) !== upload.path
  )) {
    return { ok: false as const, message: 'A different page already exists at one of these page numbers.' };
  }

  const rowsToInsert = uploads
    .filter((upload) => !existingByNumber.has(upload.pageNumber))
    .map((upload) => ({
      chapter_id: chapter.id,
      page_number: upload.pageNumber,
      image_path: upload.path,
    }));
  if (rowsToInsert.length) {
    const { error: insertError } = await supabase
      .from('chapter_pages')
      .upsert(rowsToInsert, {
        onConflict: 'chapter_id,page_number',
        ignoreDuplicates: true,
      });
    if (insertError) return { ok: false as const, message: 'Could not save chapter page records.' };
  }

  if (!publish) { revalidatePath('/creator'); return {ok:true as const,message:'Chapter saved as draft.'}; }
  const { error: updateError } = await supabase
    .from('chapters')
    .update({ status: 'published', release_at: new Date().toISOString() })
    .eq('id', chapter.id)
    .eq('status', 'draft')
    .select('id')
    .single();
  if (updateError) return { ok: false as const, message: 'Pages were saved, but the chapter could not be submitted.' };

  revalidatePath('/creator');
  revalidatePath('/admin/series');
  return { ok: true as const, message: 'Manga chapter uploaded and published.' };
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

export async function editManga(form:FormData){
 const {supabase,user}=await requireApprovedCreator();
 const id=Number(form.get('id')),title=clean(form.get('title'));
 if(!Number.isSafeInteger(id)||id<1||title.length<2||title.length>140)redirect('/creator?error=Invalid+manga');
 const {data:s}=await supabase.from('manga_series').select('id,cover_path').eq('id',id).eq('creator_id',user.id).eq('series_type','manga').single();
 if(!s)redirect('/creator?error=Manga+not+found');
 let cover_path=s.cover_path;const file=form.get('cover');
 if(file instanceof File&&file.size){const ext=mangaImageExtensions[file.type];const storage=createStorageAdminClient();if(!ext||!storage||file.size>1024*1024)redirect('/creator?error=Invalid+cover');const key='series/'+user.id+'/'+crypto.randomUUID()+'.'+ext;const {error}=await storage.storage.from('loxada-covers').upload(key,new Uint8Array(await file.arrayBuffer()),{contentType:file.type});if(error)redirect('/creator?error=Cover+upload+failed');cover_path=key;}
 const {error}=await supabase.from('manga_series').update({title,cover_path,genre:clean(form.get('genre')).slice(0,100),synopsis:clean(form.get('synopsis')).slice(0,5000)}).eq('id',id).eq('creator_id',user.id).select('id').single();
 if(error)redirect('/creator?error=Update+failed');revalidatePath('/manga');revalidatePath('/creator');redirect('/creator?message=Manga+updated');
}
export async function editMangaChapter(form:FormData){
 const {supabase,user}=await requireApprovedCreator();const id=Number(form.get('id')),sid=Number(form.get('series_id')),n=Number(form.get('chapter_number'));
 const {data:s}=await supabase.from('manga_series').select('id').eq('id',sid).eq('creator_id',user.id).eq('series_type','manga').single();
 if(!s||!Number.isSafeInteger(id)||!Number.isFinite(n)||n<0)redirect('/creator?error=Invalid+chapter');
 const {error}=await supabase.from('chapters').update({title:clean(form.get('title')).slice(0,140),chapter_number:n}).eq('id',id).eq('series_id',sid).select('id').single();
 if(error)redirect('/creator?error=Chapter+update+failed');revalidatePath('/creator');redirect('/creator/manage/'+sid);
}

export async function hideManga(form:FormData){
 const {supabase,user}=await requireApprovedCreator();const id=Number(form.get('id'));
 if(form.get('confirm')!=='yes'||!Number.isSafeInteger(id))redirect('/creator?error=Confirm+first');
 const {error}=await supabase.from('manga_series').update({publication_status:'draft'}).eq('id',id).eq('creator_id',user.id).eq('series_type','manga').eq('publication_status','published').select('id').single();
 if(error)redirect('/creator?error=Could+not+hide+manga');revalidatePath('/manga');redirect('/creator?message=Manga+returned+to+draft');
}
export async function replaceMangaPage(form:FormData){
 const {supabase,user}=await requireApprovedCreator();const sid=Number(form.get('series_id')),cid=Number(form.get('chapter_id')),pid=Number(form.get('page_id'));
 const {data:s}=await supabase.from('manga_series').select('id').eq('id',sid).eq('creator_id',user.id).eq('series_type','manga').single();
 const {data:ch}=await supabase.from('chapters').select('id,status').eq('id',cid).eq('series_id',sid).single();
 if(!s||!ch)redirect('/creator?error=Not+authorized');
 const file=form.get('image');const storage=createStorageAdminClient();
 if(!(file instanceof File)||!file.size||file.size>1024*1024||!mangaImageExtensions[file.type]||!storage)redirect('/creator?error=Invalid+image');
 const key='series-'+sid+'/chapter-'+cid+'/'+crypto.randomUUID()+'.'+mangaImageExtensions[file.type];
 const {error:upload}=await storage.storage.from('loxada-pages').upload(key,new Uint8Array(await file.arrayBuffer()),{contentType:file.type});
 if(upload)redirect('/creator?error=Upload+failed');
 const {error}=await storage.from('chapter_pages').update({image_path:key}).eq('id',pid).eq('chapter_id',cid).select('id').single();
 if(error){await storage.storage.from('loxada-pages').remove([key]);redirect('/creator?error=Page+replacement+failed');}
 revalidatePath('/read/manga/'+cid);redirect('/creator/manage/'+sid);
}
export async function reorderMangaPage(form:FormData){
 const {supabase}=await requireApprovedCreator();const sid=Number(form.get('series_id'));
 const {error}=await supabase.rpc('author_swap_pages',{p_series:sid,p_chapter:Number(form.get('chapter_id')),p_page:Number(form.get('page_id')),p_direction:form.get('direction')==='up'?-1:1});
 if(error)redirect('/creator?error=Page+reorder+failed');redirect('/creator/manage/'+sid);
}

export async function removeDraftManga(form:FormData){
 const {supabase,user}=await requireApprovedCreator();const id=Number(form.get('id'));
 if(form.get('confirm')!=='yes'||!Number.isSafeInteger(id))redirect('/creator?error=Confirm+first');
 const {error}=await supabase.rpc('author_remove_empty_manga',{p_series:id});
 if(error)redirect('/creator?error='+encodeURIComponent(error.message));
 revalidatePath('/creator');redirect('/creator?message=Empty+draft+removed');
}
