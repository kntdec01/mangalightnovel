'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function reviewAuthorApplication(decision: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles')
    .select('role,status').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'admin' || profile.status !== 'active') redirect('/');

  const id = Number(formData.get('id'));
  const note = String(formData.get('review_note') ?? '').trim();
  if (!Number.isSafeInteger(id) || id <= 0 ||
      !['approved', 'rejected'].includes(decision) || note.length > 2000) {
    redirect('/admin/authors?error=Invalid+application+or+review+decision.');
  }

  const { error } = await supabase.rpc('review_author_application', {
    p_application_id: id,
    p_decision: decision,
    p_review_note: note,
  });
  if (error) redirect('/admin/authors?error=' + encodeURIComponent(error.message));

  revalidatePath('/admin/authors');
  revalidatePath('/creator');
  redirect('/admin/authors?tab=reviewed&message=' + encodeURIComponent(decision === 'approved' ? 'Creator access approved.' : 'Application rejected.'));
}
