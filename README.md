# Selo Digital

Cartão de fidelidade digital para negócios locais portugueses, sem Apple Wallet nem Google Wallet, com contas reais e dados no Supabase.

O negócio cria a conta, o cartão de selos e o seu próprio código de negócio, o cliente cria a conta, adere ao cartão pelo código ou pela lista de negócios, mostra o QR em cada visita e soma selos até ao prémio. Ao completar o cartão, soma um prémio pronto e os selos voltam a zero. O cliente com oferta pronta gera um código de resgate de 8 dígitos, válido 10 minutos e de uso único, e o negócio valida e confirma a entrega no painel. O painel do negócio mostra ainda a análise real: clientes, selos dados, ofertas resgatadas, ofertas prontas, gráfico dos últimos 14 dias e quantas vezes cada cliente voltou. Ao tocar no nome de um cliente abre a ficha dele, com visitas, selos, ofertas, média de dias entre visitas, gráfico próprio dos últimos 14 dias e histórico recente.

Publicado em https://selo-digital-beta.vercel.app

## Como funciona

- **Entrada e recuperação:** registo de cliente e de negócio entra de imediato no painel certo, sem confirmar email. A sessão fica guardada no aparelho, recarregar a página ou reabrir a app instalada não pede entrada outra vez. Sair e voltar a entrar funciona com email e palavra-passe, com mostrar ou esconder palavra-passe e mensagens claras para email inválido, email já registado, palavra-passe errada e palavra-passe curta. Esqueci a palavra-passe envia email de recuperação com link para a app, que abre o ecrã de nova palavra-passe e entra logo a seguir. O código de adesão vindo do QR fica guardado através de registo e entrada até aderir.
- **Registo com papel:** no registo escolhe-se cliente ou negócio. Cliente cria perfil com nome e código legível único até 16 caracteres. Negócio cria o cartão com nome, categoria, selos necessários, prémio e código do negócio próprio, único, com 6 a 24 letras, números ou hífenes.
- **Cliente:** adere escrevendo o código principal ou um código promocional ativo do negócio, lendo o QR de adesão do negócio com a câmara do telemóvel, que abre a app com o código já preenchido, ou escolhendo na lista de negócios públicos, com procura por nome ou categoria e negócios já aderidos primeiro. O último espaço do cartão é uma taça e, com prémio pronto, o cartão mostra a faixa «Já podes reclamar a tua oferta» mesmo com o contador de volta a zero. Mostra o QR com o seu código pessoal e pode apagar um cartão com confirmação, no cartão ou na própria linha da lista, perdendo selos e prémios desse negócio sem apagar a conta, podendo aderir outra vez a zero.
- **Negócio:** vê e partilha o seu código no painel, mostra o QR de adesão com link `/?codigo=CODIGO` e descarrega cartaz PNG com nome, QR e código legível para montra e balcão. Edita o cartão e o código principal, que fica sempre ativo e não pode ser removido, cria códigos promocionais para campanhas, ativa, desativa e remove cada um com confirmação, sem nunca apagar clientes, cartões, selos ou prémios, e escolhe o código principal ou um promocional ativo para o QR e cartaz de adesão. Regista visita lendo o QR do cliente pela câmara, com permissão pedida só ao tocar e leitura local no aparelho, ou escrevendo o código à mão. Depois de somar um selo mostra confirmação visível «✓ Adicionado» com nome e contagem, ou «✓ Adicionado. Cartão completo» quando a oferta fica pronta. Soma selos, resgata prémios, vê a análise do negócio e o detalhe de cada cliente ao tocar no nome, com visitas, gráfico de 14 dias e histórico, valida códigos de resgate de uso único e pode apagar um cliente do seu negócio na ficha dele, com confirmação, sem apagar a conta do cliente.
- **Landing:** ambiente escuro com laranja, hero centrado, palco oval com telemóvel e cartões de demonstração tocáveis, benefícios numerados, secção de vídeo com cinco passos e player preparado, três passos, oito recursos, cartões para cliente e negócio, segurança e chamada final. Textos comerciais próprios do Selo Digital, sem linguagem técnica interna na página pública.
- **Tema claro e escuro:** o botão circular do Sol no cabeçalho alterna entre tema escuro e tema claro em toda a app, landing, entrada, registo e painéis, com ícone Sol no escuro e Lua no claro. A preferência fica guardada no aparelho, na primeira visita segue o tema do sistema e um script inicial aplica o tema antes da primeira pintura para não piscar. O telemóvel de demonstração continua escuro por dentro nos dois temas.
- **Demonstração:** os cartões no telemóvel da landing são fictícios e estão identificados como demonstração. Não há modo local com dados reais.
- **Vídeo explicativo:** o player está preparado com poster próprio e estado honesto de vídeo em breve. Quando o vídeo existir e for aprovado, basta definir `VIDEO_URL` em `src/Landing.tsx`.

## Arquitetura real

- **Frontend:** React, TypeScript e Vite, leitura de QR com jsQR carregado só quando o leitor abre, PWA instalável com manifesto, service worker e ícones próprios gerados no build a partir de fonte de texto em `scripts/pwa-icons.mjs`. O service worker guarda só a casca da app, nunca dados de contas.
- **Backend:** Supabase, projeto Selo Digital App, região eu-west-1 (Irlanda), plano Free. Autenticação por email e palavra-passe. O cliente usa a publishable key pública no código, segura com RLS ativo. A secret key nunca entra no frontend nem no repositório.
- **Tabelas:** `businesses` com `promo_code` único para o código principal de cada negócio, `promo_codes` para códigos promocionais vários por negócio, únicos em toda a app e sem colidir com códigos principais, `customers`, `cards`, `stamp_events` e `redemption_codes`, todas com Row Level Security. Os códigos de resgate ficam guardados só como impressão SHA-256 ligada ao negócio, sem leitura direta, e a confirmação desconta a oferta uma só vez numa operação atómica. Migrações em `supabase/migracao-codigos-promocionais.sql` e `supabase/migracao-analise-e-resgate.sql`. Funções auxiliares `security definer` nas policies evitam recursão entre clientes e cartões. 
- **Regras RLS:** negócios com leitura pública e escrita só do dono. Cliente só vê e altera o seu perfil, lê os seus cartões e apaga apenas o seu cartão e os eventos dele. Negócio só vê clientes que aderiram ao seu cartão, soma selos e resgata nos seus cartões, e gere apenas os seus códigos promocionais. A lista de códigos promocionais não é pública: a adesão valida o código ativo por função `validar_codigo_adesao`, que devolve só o negócio correspondente. Cliente adere criando cartão a zero, não consegue somar selos a si próprio. Cada soma e resgate fica registado em `stamp_events`.
- **Perfil após confirmação:** os dados do registo viajam nos metadados da conta, por isso o perfil de cliente ou negócio é criado na primeira entrada, mesmo quando a confirmação por email adia a sessão.

## Limites conhecidos

- **Confirmação por email desligada:** por decisão do dono a 2026-12-26, o registo entra de imediato, sem confirmar email. O perfil continua a ser criado a partir dos metadados do registo.
- **QR ainda é código legível:** o QR do cliente guarda o código pessoal fixo e o QR do negócio guarda o link de adesão com o código do negócio. Assinatura rotativa com validade curta contra fraude fica para fase seguinte. A leitura usa BarcodeDetector quando o navegador o oferece e jsQR local nos restantes, por exemplo Safari no iPhone, sem enviar imagens para servidor. A câmara exige HTTPS, permissão do utilizador e o cabeçalho Permissions-Policy com camera=(self). Se a câmara não abrir, a app diz isso de forma simples e oferece fotografia do QR descodificada localmente ou o código escrito, que continua como alternativa.
- **Cliente precisa de aderir primeiro:** pelas regras RLS, o negócio só encontra o cliente pelo código depois de ele aderir ao cartão na app. A interface explica isto quando o código não é encontrado.
- **Sem limites anti-abuso ainda:** intervalo mínimo entre selos, teto diário e papéis de funcionário ficam para fase seguinte.
- **Plano Free do Supabase:** projetos gratuitos podem pausar com inatividade prolongada e têm limites de email de autenticação.

## Testar localmente

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
```
