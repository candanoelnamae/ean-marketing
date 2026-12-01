-- ELAZEN Trading: generate new invoice/receipt identifiers as six digits only.
-- Existing invoice numbers are intentionally preserved. New invoices and their
-- receipts share the same invoice_number value, displayed as "Receipt No.".
begin;

-- Prevent invoice inserts while the sequence is synchronized with existing numbers.
lock table public.invoices in access exclusive mode;

create sequence if not exists public.invoice_number_seq;

do $$
declare
  last_number bigint;
begin
  select coalesce(
    max(nullif(substring(invoice_number from '([0-9]+)$'), '')::bigint),
    0
  )
  into last_number
  from public.invoices;

  if last_number > 0 then
    perform setval('public.invoice_number_seq', last_number, true);
  else
    perform setval('public.invoice_number_seq', 1, false);
  end if;
end $$;

create or replace function public.assign_invoice_number()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.invoice_number := lpad(nextval('public.invoice_number_seq')::text, 6, '0');
  return new;
end;
$$;

drop trigger if exists invoices_assign_invoice_number on public.invoices;
create trigger invoices_assign_invoice_number
before insert on public.invoices
for each row execute function public.assign_invoice_number();

commit;
