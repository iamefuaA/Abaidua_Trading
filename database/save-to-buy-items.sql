-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Lets the shop admin choose which products customers can pay for with Save-to-buy.
-- Adds two empty columns. Existing products, orders and prices are not changed.
alter table public.products
  add column if not exists save_to_buy boolean not null default false,
  add column if not exists save_note   text;
notify pgrst, 'reload schema';
