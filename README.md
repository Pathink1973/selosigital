# Selo Digital

Protótipo funcional de cartão de fidelidade digital para negócios locais portugueses, sem Apple Wallet nem Google Wallet.

O negócio cria um cartão de selos, o cliente cria uma conta rápida com nome e telemóvel ou email, recebe um QR pessoal e soma um selo em cada visita. Cartão completo, recompensa resgatada, cartão novo.

## Testar localmente

```bash
npm install
npm run dev
```

Fluxo de demonstração no mesmo aparelho:

1. Em **O meu cartão**, cria uma conta rápida.
2. Em **Negócio**, usa a leitura simulada ou escreve o código do cliente para somar selos.
3. Ao completar o cartão, resgata a recompensa e o cartão recomeça.

## Estado do protótipo

- Dados guardados só no aparelho, em `localStorage`. Sem recolha, sem analytics, sem chaves.
- QR gerado no browser a partir do código do cliente.
- PWA instalável com manifesto, service worker e ícones próprios.
- Leitura de QR pela câmara ainda não existe, a vista do negócio usa código escrito ou leitura simulada.

## Arquitetura proposta para produção

- **Autenticação:** conta rápida com código de verificação por email ou SMS, sem palavra-passe pesada. Sessão recuperável noutro telemóvel.
- **Base de dados por negócio:** cada negócio tem os seus cartões, clientes e visitas isolados, com regras de acesso estritas no servidor, no espírito das regras da Medicação Diária. O cliente só vê os seus cartões, o negócio só vê os seus clientes.
- **QR assinado contra fraude:** o QR deixa de ser um código fixo e passa a ser um token assinado no servidor, com validade curta e rotação, para ninguém somar selos com uma fotografia antiga. Cada soma fica registada com hora, negócio e funcionário.
- **Limites:** um selo por visita, intervalo mínimo entre selos do mesmo cliente, teto diário por negócio e registo de auditoria para resgates.
- **Custos:** plano gratuito de base de dados e alojamento chega para os primeiros negócios. Sem conta de developer Apple, porque não há passes Wallet.

## Tecnologia

React, TypeScript e Vite. Ícones da PWA gerados no build a partir de fonte de texto em `scripts/pwa-icons.mjs`.
