'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FilePreviewField } from '@/components/creator/FilePreviewField';
import { createClient } from '@/lib/supabase/client';
import {
  finalizeMangaChapterUpload,
  prepareMangaChapterUpload,
} from '@/app/creator/actions';

type SeriesOption = { id: number; title: string };
type UploadItem = { pageNumber: number; path: string; token: string; contentType: string };
type UploadPlan = { chapterId: number; uploads: UploadItem[] };

export default function MangaChapterUploadForm({
  series,
  selectedSeriesId,
}: {
  series: SeriesOption[];
  selectedSeriesId?: number;
}) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [plan, setPlan] = useState<UploadPlan | null>(null);
  const [uploadedPages, setUploadedPages] = useState<number[]>([]);
  const [publish,setPublish]=useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  function resetPlan() {
    setPlan(null);
    setUploadedPages([]);
    setError('');
  }

  async function uploadAndFinalize(
    currentPlan: UploadPlan,
    currentFiles: File[],
    completedPages: number[],
  ) {
    setWorking(true);
    setError('');
    const completed = new Set(completedPages);
    try {
      const supabase = createClient();
      for (const upload of currentPlan.uploads) {
        if (completed.has(upload.pageNumber)) continue;
        const file = currentFiles[upload.pageNumber - 1];
        if (!file) {
          setError('The selected page files changed. Start the upload again.');
          return;
        }
        const { error: uploadError } = await supabase.storage
          .from('loxada-pages')
          .uploadToSignedUrl(upload.path, upload.token, file, {
            contentType: upload.contentType,
          });
        if (uploadError) {
          setUploadedPages([...completed]);
          setError(`Could not upload page ${upload.pageNumber}. Retry the upload.`);
          return;
        }
        completed.add(upload.pageNumber);
        setUploadedPages([...completed]);
      }

      const result = await finalizeMangaChapterUpload(
        currentPlan.chapterId,
        currentPlan.uploads.map(({ pageNumber, path }) => ({ pageNumber, path })), publish,
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push(`/creator?message=${encodeURIComponent(result.message)}`);
      router.refresh();
    } catch {
      setUploadedPages([...completed]);
      setError('The upload was interrupted. Retry to continue without replacing completed pages.');
    } finally {
      setWorking(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    if (plan) {
      await uploadAndFinalize(plan, files, uploadedPages);
      return;
    }
    if (!files.length) {
      setError('Select at least one page image.');
      return;
    }

    const formData = new FormData(event.currentTarget);
    const seriesId = Number(formData.get('series_id'));
    const chapterNumber = Number(formData.get('chapter_number'));
    const accessType = formData.get('access_type') === 'paid' ? 'paid' : 'free';
    const title = String(formData.get('title') ?? '').trim();
    setWorking(true);
    setError('');
    try {
      const result = await prepareMangaChapterUpload({
        seriesId,
        chapterNumber,
        title,
        accessType,
        pages: files.map((file) => ({
          name: file.name,
          type: file.type,
          size: file.size,
        })),
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setPlan(result);
      setUploadedPages([]);
      await uploadAndFinalize(result, files, []);
    } catch {
      setError('Could not prepare the chapter upload. Please try again.');
    } finally {
      setWorking(false);
    }
  }

  return (
    <form
      className="auth-form"
      onSubmit={onSubmit}
      onChange={(event) => {
        if (plan && event.target instanceof HTMLInputElement && ['chapter_number', 'title'].includes(event.target.name)) {
          resetPlan();
        }
        if (plan && event.target instanceof HTMLSelectElement) resetPlan();
      }}
    >
      <div className="panel-grid-2">
        <label>
          Manga series
          <select name="series_id" defaultValue={selectedSeriesId} required disabled={working || !!plan}>
            {series.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Access tier
          <select name="access_type" defaultValue="free" disabled={working || !!plan}>
            <option value="free">Free to read</option>
            <option value="paid">Paid / Premium</option>
          </select>
        </label>
        <label>
          Chapter number
          <input
            type="number"
            name="chapter_number"
            step="0.1"
            min="0"
            required
            placeholder="e.g. 1"
            disabled={working || !!plan}
          />
        </label>
        <label>
          Chapter title (optional)
          <input name="title" maxLength={140} placeholder="e.g. The First Sparks" disabled={working || !!plan} />
        </label>
      </div>
      <FilePreviewField
        name="pages"
        label="Chapter page images"
        accept="image/jpeg,image/png,image/webp"
        multiple
        required
        disabled={working || !!plan}
        onFilesChange={(selected) => {
          setFiles(selected);
          if (plan) resetPlan();
        }}
        helper="Select up to 100 JPG, PNG, or WebP files in reading order (8 MB each, 400 MB total)."
      />
      {plan && (
        <p className="muted" role="status">
          Draft chapter {plan.chapterId} is ready. Completed pages will not be replaced if you retry.
        </p>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <label><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)} disabled={working}/> Publish chapter after upload</label>
      <div>
        <button className="btn" type="submit" disabled={working}>
          {working
            ? 'Uploading pages…'
            : plan
              ? 'Retry upload and submit'
              : 'Upload & submit manga chapter'}
        </button>
      </div>
    </form>
  );
}
