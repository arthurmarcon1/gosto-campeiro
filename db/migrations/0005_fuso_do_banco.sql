-- Fuso padrão do banco: America/Sao_Paulo.
-- Alguns provedores (ex.: o pooler do Neon) ignoram o TimeZone mandado na conexão,
-- então o padrão fica gravado no próprio banco. Vale para as próximas conexões.
do $$
begin
  execute format('alter database %I set timezone = %L', current_database(), 'America/Sao_Paulo');
end $$;
