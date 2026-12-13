insert into auth.users values ('00000000-0000-0000-0000-00000000000a','a@x.test'), ('00000000-0000-0000-0000-00000000000b','b@x.test');

create function public.expect_fail(stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'ok, blocked: %', sqlerrm; return; end;
  raise exception 'SHOULD HAVE FAILED: %', stmt;
end $$;
create function public.expect_rows(stmt text, n int) returns void language plpgsql as $$
declare c int;
begin
  execute stmt; get diagnostics c = row_count;
  if c <> n then raise exception 'expected % rows, got %: %', n, c, stmt; end if;
  raise notice 'ok, % rows: %', n, stmt;
end $$;

set role anon;
select expect_fail($$insert into reviews (place_id, privacy_rating) values ('p1', 5)$$);
select expect_fail($$insert into public_reviews (place_id, privacy_rating) values ('p1', 5)$$);
select expect_fail($$select * from reviews$$);
select expect_fail($$select * from profiles$$);
select expect_fail($$select save_place_location('p1', 1, 1)$$);
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
select expect_rows($$insert into reviews (place_id, privacy_rating, pads_availability) values ('p1', 5, 'available')$$, 1);
select expect_fail($$insert into reviews (place_id, privacy_rating) values ('p1', 4)$$);
select expect_fail($$insert into reviews (place_id, user_id, privacy_rating) values ('p2', '00000000-0000-0000-0000-00000000000b', 4)$$);
select expect_fail($$insert into reviews (place_id, written_review) values ('p3', 'text only')$$);
select expect_fail($$insert into reviews (place_id, pads_availability) values ('p3', 'not_sure')$$);
select expect_fail($$insert into reviews (place_id, privacy_rating) values ('p3', 6)$$);
select expect_rows($$insert into reviews (place_id, unsafe) values ('p4', true)$$, 1);
select expect_rows($$delete from reviews where place_id = 'p4'$$, 1);
select expect_fail($$insert into reviews (place_id, unsafe) values ('p4', false)$$);
select expect_fail($$insert into reviews (place_id, privacy_rating, created_at) values ('p3', 3, now() - interval '1 year')$$);
select expect_fail($$update reviews set place_id = 'p9'$$);
select expect_rows($$select save_place_location('p1', 27.7, 85.3)$$, 1);
select expect_fail($$insert into place_locations values ('zz', 1, 1)$$);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', false);
select expect_rows($$select * from reviews$$, 0);
select expect_rows($$update reviews set privacy_rating = 1 where place_id = 'p1'$$, 0);
select expect_rows($$delete from reviews where place_id = 'p1'$$, 0);
select expect_fail($$update public_reviews set privacy_rating = 1$$);
select expect_fail($$delete from public_reviews$$);
select expect_fail($$select save_place_location('p1', 0, 0)$$);
reset role;

set role anon;
select expect_rows($$select * from public_reviews$$, 1);
select expect_fail($$select user_id from public_reviews$$);
select expect_rows($$select * from place_locations$$, 1);
reset role;

update place_locations set fetched_at = now() - interval '31 days';
set role anon;
select expect_rows($$select * from place_locations$$, 0);
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
select expect_rows($$select save_place_location('p1', 27.7, 85.3)$$, 1);
select expect_rows($$update reviews set privacy_rating = 3 where place_id = 'p1'$$, 1);
select expect_rows($$delete from reviews where place_id = 'p1'$$, 1);
reset role;
select expect_rows($$select * from place_locations$$, 0);
\echo ALL DATABASE SECURITY TESTS PASSED
