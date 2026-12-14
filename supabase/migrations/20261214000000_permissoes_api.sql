-- =============================================================================
-- Duda OS · Permissões da API para usuárias logadas
-- Projetos novos do Supabase não dão mais SELECT/INSERT/UPDATE/DELETE ao papel
-- "authenticated" nas tabelas criadas pelo SQL. Sem isso o app não lê nem grava.
-- O RLS continua garantindo que cada pessoa só acessa as próprias linhas.
-- O papel "anon" (visitante sem login) continua sem acesso.
-- Já aplicada no Supabase em 14/12/2026. Pode ser executada de novo sem efeito.
-- =============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
