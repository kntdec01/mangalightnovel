-- Phase 1 Role & SECURITY DEFINER Verification Test (safe to run inside a rolled-back transaction)
BEGIN;

DO $$
DECLARE
  v_admin uuid;
  v_author1 uuid;
  v_author2 uuid;
  v_customer uuid;
  v_series_id bigint;
  v_chapter_id bigint;
  v_placed_order_id bigint;
  v_own_draft_id bigint;
  v_other_draft_id bigint;
  v_updated_count int;
  v_msg text;
BEGIN
  SELECT id INTO v_admin FROM public.profiles WHERE role = 'admin' AND status = 'active' LIMIT 1;
  SELECT id INTO v_author1 FROM public.profiles WHERE role = 'author' AND status = 'active' ORDER BY created_at LIMIT 1;
  SELECT id INTO v_author2 FROM public.profiles WHERE role = 'author' AND status = 'active' AND id <> v_author1 ORDER BY created_at LIMIT 1;
  SELECT id INTO v_customer FROM public.profiles WHERE role = 'customer' AND status = 'active' LIMIT 1;
  SELECT id INTO v_series_id FROM public.manga_series LIMIT 1;
  SELECT id INTO v_chapter_id FROM public.chapters LIMIT 1;
  SELECT id INTO v_placed_order_id FROM public.orders WHERE order_status = 'placed' LIMIT 1;

  -- 1. Reader calling admin RPCs must be rejected with 'forbidden'
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_customer, 'role', 'authenticated')::text, true);

  BEGIN
    PERFORM public.review_series(v_series_id, 'published', 'test');
    RAISE EXCEPTION 'Expected reader review_series to fail';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'forbidden' THEN RAISE EXCEPTION 'Unexpected error: %', SQLERRM; END IF;
  END;

  BEGIN
    PERFORM public.review_chapter('manga', v_chapter_id, 'published', 'test');
    RAISE EXCEPTION 'Expected reader review_chapter to fail';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'forbidden' THEN RAISE EXCEPTION 'Unexpected error: %', SQLERRM; END IF;
  END;

  BEGIN
    PERFORM public.advance_order(v_placed_order_id, 'processing');
    RAISE EXCEPTION 'Expected reader advance_order to fail';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'forbidden' THEN RAISE EXCEPTION 'Unexpected error: %', SQLERRM; END IF;
  END;

  -- 2. Author can only touch their own drafts
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_author1, 'role', 'authenticated')::text, true);
  INSERT INTO public.manga_series(creator_id, title, slug, publication_status)
  VALUES (v_author1, 'Author 1 Draft', 'author-1-draft-test', 'draft')
  RETURNING id INTO v_own_draft_id;

  -- Author 1 cannot directly publish their own draft
  BEGIN
    UPDATE public.manga_series SET publication_status = 'published' WHERE id = v_own_draft_id;
    RAISE EXCEPTION 'Expected direct author publish to fail RLS';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Switch to Author 2: create own draft, verify Author 2 cannot update Author 1's draft
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_author2, 'role', 'authenticated')::text, true);
  INSERT INTO public.manga_series(creator_id, title, slug, publication_status)
  VALUES (v_author2, 'Author 2 Draft', 'author-2-draft-test', 'draft')
  RETURNING id INTO v_other_draft_id;

  UPDATE public.manga_series SET title = 'Hijacked' WHERE id = v_own_draft_id;
  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  IF v_updated_count <> 0 THEN
    RAISE EXCEPTION 'Author 2 unexpectedly updated Author 1 draft';
  END IF;

  -- 3. Admin calling admin RPCs succeeds
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  PERFORM public.review_series(v_own_draft_id, 'published', 'Looks great');
  PERFORM public.review_chapter('manga', v_chapter_id, 'published', 'Approved');
  PERFORM public.advance_order(v_placed_order_id, 'processing');

  -- Reset role before finishing
  EXECUTE 'RESET ROLE';
END $$;

ROLLBACK;
