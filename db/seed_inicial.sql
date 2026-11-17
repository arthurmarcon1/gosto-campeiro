-- Cardápio real do Gosto Campeiro (preços passados pelo Nilton em 17/11/2026)
-- e nomes de quem usa. Pode rodar em produção (só uma vez).
-- CUSTO: está 0 em tudo. Preencha com o Nilton (aba Estoque) para o lucro sair certo.
insert into usuarios (nome) values ('Nilton'), ('Rafaela'), ('Diovanna'), ('Arthur')
on conflict (nome) do nothing;

insert into produtos (nome, preco, unidade, categoria, ordem) values
  ('Frango assado',          60.00, 'un', 'Frango',     1),
  ('Coxa e sobrecoxa (par)', 12.00, 'un', 'Frango',     2),
  ('Risoto (prato)',         12.00, 'un', 'Risoto',     3),
  ('Costela desossada',      85.00, 'kg', 'Costela',    4),
  ('Costela normal',         75.00, 'kg', 'Costela',    5),
  ('Costela de porco',       50.00, 'kg', 'Costela',    6),
  ('Maionese (porção)',      12.00, 'un', 'Acompanhamento', 7),
  ('Polenta',                10.00, 'un', 'Acompanhamento', 8),  -- estava na planilha; confirmar se continua
  ('Pudim',                  40.00, 'un', 'Sobremesa',  9),
  ('Torta de bolacha',       25.00, 'un', 'Sobremesa',  10);
-- ATENÇÃO: a planilha atual cobra "Carne (kg)" a R$ 74,90 (tabela diz R$ 65) e porco a R$ 50 (tabela diz R$ 45).
-- Os preços acima são os que o Nilton passou; confirmar com ele antes do piloto.
