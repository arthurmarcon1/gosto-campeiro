# Gosto Campeiro · Central de Pedidos

Sistema de pedidos, estoque do dia, encomendas e fechamento do Gosto Campeiro (Santiago/RS).

- Contexto, regras e convenções: [CLAUDE.md](CLAUDE.md)
- O que o sistema faz, tela por tela: [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md)
- Revisão e roteiro do piloto: [docs/PILOTO.md](docs/PILOTO.md)
- Banco, Supabase e Vercel: [docs/DEPLOY.md](docs/DEPLOY.md)

## Rodar na máquina

```bash
cp .env.example .env.local   # troque LOJA_CODIGO e SESSAO_SEGREDO
docker compose up -d
npm install
npm run db:migrate && npm run db:seed
npm run dev                  # http://localhost:3000
```
