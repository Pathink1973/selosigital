import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

// Video explicativo: quando o ficheiro existir e for aprovado, basta
// colocar aqui o caminho ou endereco do video. Vazio mostra o estado honesto.
const VIDEO_URL = '';

interface Props {
  utilizador: boolean;
  rotuloPainel: string;
  onComecar: (papel: 'cliente' | 'negocio') => void;
  onEntrar: () => void;
}

interface CartaoDemo {
  nome: string;
  icone: string;
  etiqueta: string;
  valor: string;
  premio: string;
  total: number;
  selos: number;
  classe: string;
  detalhe: 'estrelas' | 'pontos' | 'barra';
  faltam?: number;
}

const CARTOES_DEMO: CartaoDemo[] = [
  { nome: 'Padaria Trigo Dourado', icone: '🥐', etiqueta: 'PONTOS', valor: '340', premio: 'Cesta de pães', total: 10, selos: 10, faltam: 160, classe: 'demo-creme', detalhe: 'estrelas' },
  { nome: 'Café da Praça', icone: '☕', etiqueta: 'SELOS', valor: '6/10', premio: 'Um café grátis', total: 10, selos: 6, classe: 'demo-dourado', detalhe: 'pontos' },
  { nome: 'Pizzaria Forno Alto', icone: '🍕', etiqueta: 'SELOS', valor: '8/10', premio: 'Uma pizza grátis', total: 10, selos: 8, classe: 'demo-pizza', detalhe: 'pontos' },
  { nome: 'Gelataria do Largo', icone: '🍨', etiqueta: 'SELOS', valor: '4/8', premio: 'Um gelado grátis', total: 8, selos: 4, classe: 'demo-roxo', detalhe: 'barra' },
  { nome: 'Barbearia do Largo', icone: '💈', etiqueta: 'CORTES', valor: '3/5', premio: 'Um corte grátis', total: 5, selos: 3, classe: 'demo-frente', detalhe: 'pontos' },
];

const CHAMADAS = [
  { numero: '01', lado: 'direita', titulo: 'Clientes que voltam mais', texto: 'O prémio no telemóvel dá ao cliente um motivo para escolher a tua loja outra vez.' },
  { numero: '02', lado: 'esquerda', titulo: 'Fim do cartão de papel', texto: 'Sem carimbo, sem cartão perdido: os selos ficam guardados na conta do cliente.' },
  { numero: '03', lado: 'direita', titulo: 'Códigos promocionais para campanhas', texto: 'Cria códigos para a montra, para uma campanha ou para cada canal, sem mexer no código principal.' },
  { numero: '04', lado: 'esquerda', titulo: 'Conheces os teus clientes', texto: 'No painel vês quem volta, quando foi a última visita e quem anda desaparecido.' },
];

const BENEFICIOS = [
  { titulo: 'Cliente que volta', texto: 'O cartão vive no telemóvel e lembra o cliente de que o prémio está perto. Quem está a dois selos, volta.' },
  { titulo: 'Sem papel, sem esquecimentos', texto: 'Acabaram os cartões de papel perdidos na carteira. Os selos ficam guardados na conta do cliente.' },
  { titulo: 'Sem Wallet, sem instalar apps da loja', texto: 'Conta rápida com email e palavra-passe, cartão aberto no navegador ou instalado no ecrã principal.' },
  { titulo: 'Prémio sem contas de cabeça', texto: 'Cartão completo, prémio pronto a resgatar e selos a zero. A app faz as contas, a caixa só confirma.' },
];

const PASSOS_VIDEO = [
  'O negócio cria a conta e define selos e prémio.',
  'O cliente cria a conta e adere ao cartão.',
  'Em cada visita, o cliente mostra o QR ou o código.',
  'O negócio regista a visita e o selo entra na hora.',
  'Cartão completo, prémio resgatado na caixa.',
];

const PASSOS = [
  { titulo: 'Cria o cartão do teu negócio', texto: 'Nome, categoria, número de selos e prémio. Por exemplo, oito cafés valem um café grátis. Fica pronto em minutos.' },
  { titulo: 'Convida os teus clientes', texto: 'Partilha a app na caixa. O cliente cria a conta rápida, adere ao teu cartão e recebe o QR pessoal.' },
  { titulo: 'Sela visitas e recompensa', texto: 'Em cada visita somas um selo pelo código. Ao completar, o prémio fica pronto e o cartão volta a zero.' },
];

const RECURSOS = [
  { titulo: 'A marca do teu negócio', texto: 'O cartão mostra o nome, a categoria e o prémio que definiste, do teu jeito.' },
  { titulo: 'Cartão no telemóvel, sem Wallet', texto: 'Funciona no navegador e pode ser instalado no ecrã principal, sem Apple Wallet nem Google Wallet.' },
  { titulo: 'Conta rápida', texto: 'Email e palavra-passe, entrada imediata no cartão. Sem formulários longos para o cliente desistir a meio.' },
  { titulo: 'Código e QR pessoal', texto: 'Cada cliente tem um código legível e um QR para mostrar na caixa em segundos.' },
  { titulo: 'Registo de visita simples', texto: 'Lês o QR do cliente com a câmara, ou escreves o código, e o selo entra na hora.' },
  { titulo: 'Prémio automático', texto: 'Ao completar os selos, o prémio fica pronto e o cartão recomeça a zero, sem contas manuais.' },
  { titulo: 'Lista de clientes com cartão', texto: 'Vês quem aderiu, quantos selos tem e quem já tem prémio por resgatar.' },
  { titulo: 'Os teus clientes, só teus', texto: 'Cada cliente vê apenas os seus cartões. Tu vês apenas quem aderiu ao teu cartão.' },
];

const SEGURANCA = [
  'Cada cliente só vê os seus cartões e os seus selos.',
  'O negócio só vê os clientes que aderiram ao seu cartão.',
  'A palavra-passe de cada pessoa nunca é visível para ninguém.',
  'Selos guardados na conta, mesmo que o cliente troque de telemóvel.',
  'O cliente pode apagar um cartão quando quiser, sem apagar a conta.',
];

function DetalheCartao({ cartao }: { cartao: CartaoDemo }) {
  if (cartao.detalhe === 'estrelas') {
    return (
      <span className="demo-estrelas" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={i < 3 ? 'estrela cheia' : 'estrela'}>★</span>
        ))}
      </span>
    );
  }
  if (cartao.detalhe === 'barra') {
    return (
      <span className="demo-barra" aria-hidden="true">
        <span style={{ width: `${(cartao.selos / cartao.total) * 100}%` }} />
      </span>
    );
  }
  return (
    <span className="demo-pontinhos" aria-hidden="true">
      {Array.from({ length: cartao.total }, (_, i) => (
        <span key={i} className={i < cartao.selos ? 'pontinho cheio' : 'pontinho'} />
      ))}
    </span>
  );
}

function CartaoDemoVista({ cartao, expandido, qrDemo }: { cartao: CartaoDemo; expandido: boolean; qrDemo: string }) {
  if (!expandido) {
    return (
      <div className={`cartao-demo ${cartao.classe}`}>
        <span className="demo-icone" aria-hidden="true">{cartao.icone}</span>
        <strong className="demo-nome">{cartao.nome}</strong>
        <span className="demo-valor">
          <small>{cartao.etiqueta}</small>
          <b>{cartao.valor}</b>
          <DetalheCartao cartao={cartao} />
        </span>
      </div>
    );
  }
  const faltam = cartao.faltam ?? cartao.total - cartao.selos;
  return (
    <div className={`cartao-demo expandido ${cartao.classe}`}>
      <div className="demo-frente-topo">
        <span className="demo-icone grande" aria-hidden="true">{cartao.icone}</span>
        <strong className="demo-nome">{cartao.nome}</strong>
        <span className="demo-valor">
          <small>{cartao.etiqueta}</small>
          <b>{cartao.valor}</b>
        </span>
      </div>
      <div className="demo-circulos" aria-label={`${cartao.selos} de ${cartao.total} selos`}>
        {Array.from({ length: cartao.total }, (_, i) => (
          <span key={i} className={i < cartao.selos ? 'demo-circulo cheio' : 'demo-circulo'}>
            {i < cartao.selos ? '✓' : ''}
          </span>
        ))}
      </div>
      <div className="demo-frente-baixo">
        <span className="demo-coluna">
          <small>CLIENTE</small>
          <b>LUÍS COSTA</b>
        </span>
        <span className="demo-coluna">
          <small>FALTAM {faltam} PARA</small>
          <b>{cartao.premio}</b>
        </span>
        <span className="demo-qr">
          {qrDemo && <img src={qrDemo} alt="" width={56} height={56} />}
        </span>
      </div>
    </div>
  );
}

const PERGUNTAS_RAPIDAS = ['Como funciona na prática?', 'Quanto custa?', 'Serve para o meu negócio?'];

const RESPOSTAS: { chaves: string[]; texto: string }[] = [
  { chaves: ['quanto custa', 'preço', 'preco', 'custo', 'pagar', 'mensalidade'], texto: 'Ainda estamos em fase de lançamento e o preço final não está definido. Cria a tua conta, experimenta o cartão e fala connosco para saberes as condições de lançamento. Não prometemos preços que ainda não existem.' },
  { chaves: ['serve para', 'meu negócio', 'meu negocio', 'café', 'cafe', 'barbearia', 'restaurante', 'padaria', 'loja'], texto: 'Serve para negócios com clientes que voltam: cafés, padarias, barbearias, restaurantes, gelatarias e lojas de bairro. Defines quantos selos valem o prémio e começas a selar visitas no mesmo dia.' },
  { chaves: ['como funciona', 'prática', 'pratica', 'começar', 'comecar'], texto: 'O negócio cria a conta, define selos e prémio e recebe o seu código e o QR para o balcão. O cliente adere com esse código ou QR, mostra o QR pessoal em cada visita e o negócio soma o selo. Ao completar, o prémio fica pronto a reclamar.' },
  { chaves: ['qr', 'câmara', 'camara', 'fotografia', 'foto', 'iphone', 'atalho'], texto: 'Há QR nos dois sentidos: o cliente adere pelo QR do negócio e o negócio lê o QR do cliente para somar o selo. No atalho instalado no iPhone, a leitura faz-se tirando uma fotografia ao QR, porque o iOS não ativa a câmara ao vivo na app instalada. No Safari, a leitura é ao vivo.' },
  { chaves: ['nfc', 'autocolante', 'encostar', 'encosta', 'balcão', 'balcao'], texto: 'Sim, com autocolantes NFC no balcão. O cliente encosta o telemóvel e a app abre logo: um autocolante para aderir ao cartão e outro, junto à caixa, para mostrar o cartão com o QR grande. Os links para gravar estão no painel do negócio. O selo continua a ser somado pelo negócio, a ler o QR do cliente, por isso ninguém soma selos sozinho.' },
  { chaves: ['promocional', 'promocionais', 'campanha', 'código do negócio', 'codigo do negocio'], texto: 'Cada negócio tem o seu código principal, sempre ativo para o cartaz do balcão, e pode criar códigos promocionais para campanhas ou canais diferentes. Desativar um código promocional não apaga clientes nem selos.' },
  { chaves: ['resgate', 'resgatar', 'prémio', 'premio', 'reclamar', 'uso único', 'uso unico'], texto: 'Quando o cartão completa, o cliente gera um código de resgate de uso único, válido 10 minutos. O negócio valida o código no painel, confirma a entrega e o prémio é descontado uma só vez.' },
  { chaves: ['análise', 'analise', 'estatística', 'estatistica', 'última visita', 'ultima visita', 'voltou', 'desaparecido'], texto: 'No painel do negócio vês clientes, selos dados, prémios resgatados e prontos, gráfico dos últimos 14 dias e, por cliente, quantas vezes voltou e quando foi a última visita.' },
  { chaves: ['apagar', 'remover', 'eliminar'], texto: 'O cliente pode apagar um cartão quando quiser, sem apagar a conta. O negócio pode apagar um cliente do seu cartão na ficha dele, com confirmação. Os selos desse cartão perdem-se e o cliente pode aderir outra vez do zero.' },
  { chaves: ['tema', 'escuro', 'claro', 'sol', 'lua'], texto: 'A app tem tema claro e escuro. Toca no ícone do sol ou da lua no cabeçalho para trocar. A escolha fica guardada no aparelho.' },
  { chaves: ['wallet', 'instalar', 'loja', 'app store', 'google play'], texto: 'Não precisas de Apple Wallet, Google Wallet nem de instalar da loja. Funciona no navegador e pode ser adicionado ao ecrã principal como atalho.' },
  { chaves: ['conta', 'registar', 'email', 'palavra-passe', 'confirmação', 'confirmacao'], texto: 'A conta é rápida, com email e palavra-passe, e entras de imediato, sem esperar confirmação por email. Se esqueceres a palavra-passe, tens recuperação na entrada.' },
];

function responder(pergunta: string): string {
  const q = pergunta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const achada = RESPOSTAS.find((r) => r.chaves.some((c) => q.includes(c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))));
  return achada ? achada.texto : 'Ainda não sei responder a isso. Experimenta uma das perguntas rápidas, ou cria a tua conta e fala connosco.';
}

function ChatDuvidas() {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [mensagens, setMensagens] = useState<{ de: 'assistente' | 'utilizador'; texto: string }[]>([
    { de: 'assistente', texto: 'Olá! Pergunta o que quiseres sobre o Selo Digital ou sobre como fazer o teu cliente voltar.' },
  ]);
  const enviar = (pergunta: string) => {
    const limpa = pergunta.trim();
    if (!limpa) return;
    setMensagens((m) => [...m, { de: 'utilizador', texto: limpa }, { de: 'assistente', texto: responder(limpa) }]);
    setTexto('');
  };
  const recomecar = () => setMensagens([{ de: 'assistente', texto: 'Olá! Pergunta o que quiseres sobre o Selo Digital ou sobre como fazer o teu cliente voltar.' }]);
  return (
    <>
      <button type="button" className="chat-botao" onClick={() => setAberto((a) => !a)} aria-label={aberto ? 'Fechar assistente de dúvidas' : 'Abrir assistente de dúvidas'} aria-expanded={aberto}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></svg>
      </button>
      {aberto && (
        <section className="chat-painel" aria-label="Assistente do Selo Digital">
          <header className="chat-cabecalho">
            <div>
              <strong>Assistente do Selo Digital</strong>
              <small>Respostas rápidas às dúvidas mais comuns</small>
            </div>
            <span className="chat-acoes">
              <button type="button" onClick={recomecar} aria-label="Recomeçar conversa">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
              </button>
              <button type="button" onClick={() => setAberto(false)} aria-label="Fechar assistente">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </span>
          </header>
          <div className="chat-mensagens">
            {mensagens.map((m, i) => (
              <p key={i} className={`chat-msg ${m.de}`}>{m.texto}</p>
            ))}
            <div className="chat-rapidas">
              {PERGUNTAS_RAPIDAS.map((q) => (
                <button key={q} type="button" onClick={() => enviar(q)}>{q}</button>
              ))}
            </div>
          </div>
          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <label className="chat-campo">
              <span className="sr-only">Escreve a tua pergunta</span>
              <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreve a tua pergunta" />
            </label>
            <button type="submit" className="chat-enviar" aria-label="Enviar pergunta">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>
            </button>
          </form>
          <p className="chat-nota">Não envies palavras-passe nem dados de clientes.</p>
        </section>
      )}
    </>
  );
}

export default function Landing({ utilizador, rotuloPainel, onComecar, onEntrar }: Props) {
  const [demoAtivo, setDemoAtivo] = useState(CARTOES_DEMO.length - 1);
  const [qrDemo, setQrDemo] = useState('');
  useEffect(() => {
    QRCode.toDataURL('SELO-DIGITAL-DEMONSTRACAO', { width: 160, margin: 0, color: { dark: '#111111', light: '#ffffff' } })
      .then(setQrDemo)
      .catch(() => setQrDemo(''));
  }, []);
  const [videoPedido, setVideoPedido] = useState(false);
  const ordenados = [...CARTOES_DEMO.filter((_, i) => i !== demoAtivo), CARTOES_DEMO[demoAtivo]];

  return (
    <main className="landing">
      <section className="hero">
        <span className="pilula-etiqueta"><span className="ponto" aria-hidden="true" /> Cartão de fidelidade digital</span>
        <h1>Faz o cliente voltar,<br />selo a selo.</h1>
        <p className="hero-sub">
          O cartão de selos do teu café, barbearia ou restaurante, guardado no telemóvel
          do cliente. Sem papel perdido, sem Wallet, sem app da loja. Ele adere, mostra
          o QR em cada visita e vê o prémio a aproximar-se.
        </p>
        <button className="botao-principal" onClick={() => onComecar('negocio')}>
          {utilizador ? rotuloPainel : 'Criar o cartão do meu negócio'}
        </button>
        {!utilizador && (
          <button className="link-laranja" onClick={() => onComecar('cliente')}>
            Sou cliente, quero o meu cartão
          </button>
        )}

        <div className="palco">
          <div className="palco-grelha">
          {CHAMADAS.filter((c) => c.lado === 'esquerda').map((c) => (
            <aside key={c.numero} className={`chamada esquerda chamada-${c.numero}`}>
              <span className="chamada-numero">{c.numero}</span>
              <h2>{c.titulo}</h2>
              <p>{c.texto}</p>
            </aside>
          ))}
          <div className="telemovel-demo" aria-label="Demonstração de cartões de fidelidade no telemóvel">
            <div className="demo-estado" aria-hidden="true">
              <span className="demo-hora">9:41</span>
              <span className="ilha" />
              <span className="demo-sinais">
                <svg viewBox="0 0 52 14" width="52" height="14" focusable="false">
                  <rect x="0" y="9" width="3" height="5" rx="1" fill="#fff" />
                  <rect x="5" y="6" width="3" height="8" rx="1" fill="#fff" />
                  <rect x="10" y="3" width="3" height="11" rx="1" fill="#fff" />
                  <rect x="15" y="0" width="3" height="14" rx="1" fill="#fff" opacity=".45" />
                  <path d="M24 5.5a7 7 0 0 1 9 0M26 8.6a3.6 3.6 0 0 1 5 0" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                  <circle cx="28.5" cy="11.6" r="1.3" fill="#fff" />
                  <rect x="37" y="2" width="12" height="10" rx="3" fill="none" stroke="#fff" opacity=".55" />
                  <rect x="38.6" y="3.6" width="7.5" height="6.8" rx="1.6" fill="#fff" />
                  <rect x="50" y="5" width="2" height="4" rx="1" fill="#fff" opacity=".55" />
                </svg>
              </span>
            </div>
            <div className="demo-carteira" aria-hidden="true">
              <strong>Carteira</strong>
              <span className="demo-carteira-botoes">
                <span>+</span>
                <span>
                  <svg viewBox="0 0 24 24" width="17" height="17" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
                </span>
                <span>•••</span>
              </span>
            </div>
            <div className="pilha-cartoes">
              {ordenados.map((cartao, posicao) => {
                const frente = posicao === ordenados.length - 1;
                return (
                  <button
                    key={cartao.nome}
                    type="button"
                    className={`pilha-item ${frente ? 'frente' : ''}`}
                    onClick={() => setDemoAtivo(CARTOES_DEMO.indexOf(cartao))}
                    aria-label={`Ver cartão de demonstração ${cartao.nome}`}
                    aria-pressed={frente}
                  >
                    <CartaoDemoVista cartao={cartao} expandido={frente} qrDemo={qrDemo} />
                  </button>
                );
              })}
            </div>
          </div>
          {CHAMADAS.filter((c) => c.lado === 'direita').map((c) => (
            <aside key={c.numero} className={`chamada direita chamada-${c.numero}`}>
              <span className="chamada-numero">{c.numero}</span>
              <h2>{c.titulo}</h2>
              <p>{c.texto}</p>
            </aside>
          ))}
          </div>
          <p className="demo-nota">Toca num cartão para ver cada negócio. Demonstração, negócios fictícios.</p>
        </div>
      </section>

      <section className="seccao-landing" aria-label="Benefícios">
        <ol className="beneficios">
          {BENEFICIOS.map((b, i) => (
            <li key={b.titulo}>
              <span className="beneficio-numero">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h2><span className="ponto-luminoso" aria-hidden="true" />{b.titulo}</h2>
                <p>{b.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="seccao-landing" aria-label="Vídeo explicativo">
        <span className="pilula-etiqueta"><span className="ponto" aria-hidden="true" /> Vídeo explicativo</span>
        <h2 className="titulo-seccao">Como se usa o Selo Digital</h2>
        <p className="texto-seccao">
          Do primeiro cartão ao prémio resgatado, são cinco passos simples para o negócio
          e para o cliente.
        </p>
        <ol className="passos-video">
          {PASSOS_VIDEO.map((passo, i) => (
            <li key={passo}>
              <span className="quadrado-numero" aria-hidden="true">{i + 1}</span>
              <span>{passo}</span>
            </li>
          ))}
        </ol>
        <button className="botao-principal" onClick={() => onComecar('negocio')}>
          {utilizador ? rotuloPainel : 'Começar agora'}
        </button>

        <div className="video-cartao">
          {VIDEO_URL ? (
            <video className="video-player" controls preload="metadata" src={VIDEO_URL}>
              O teu navegador não consegue reproduzir este vídeo.
            </video>
          ) : (
            <div className="video-poster" role="img" aria-label="Poster do vídeo explicativo do Selo Digital, vídeo em breve">
              <svg className="video-poster-arte" viewBox="0 0 640 360" aria-hidden="true" focusable="false">
                <defs>
                  <linearGradient id="poster-laranja" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f97316" />
                    <stop offset="1" stopColor="#ea580c" />
                  </linearGradient>
                </defs>
                <rect width="640" height="360" fill="#101012" />
                <ellipse cx="320" cy="330" rx="300" ry="120" fill="#1b1c1f" />
                <rect x="70" y="70" width="300" height="180" rx="28" fill="url(#poster-laranja)" transform="rotate(-6 220 160)" />
                <circle cx="130" cy="130" r="20" fill="#ffffff" opacity="0.95" />
                <circle cx="190" cy="118" r="20" fill="#ffffff" opacity="0.8" />
                <circle cx="250" cy="106" r="20" fill="none" stroke="#ffffff" strokeWidth="3" strokeDasharray="6 6" opacity="0.85" />
                <rect x="420" y="50" width="130" height="260" rx="30" fill="#141518" stroke="#2c2d31" strokeWidth="2" />
                <rect x="438" y="86" width="94" height="120" rx="18" fill="url(#poster-laranja)" />
                <circle cx="462" cy="120" r="11" fill="#ffffff" />
                <circle cx="492" cy="120" r="11" fill="#ffffff" opacity="0.75" />
                <circle cx="462" cy="152" r="11" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="4 4" />
                <rect x="452" y="226" width="66" height="10" rx="5" fill="#3a3b40" />
                <rect x="464" y="248" width="42" height="10" rx="5" fill="#2c2d31" />
              </svg>
              <button
                type="button"
                className="video-play"
                onClick={() => setVideoPedido(true)}
                aria-label="Reproduzir vídeo explicativo, ainda em breve"
              >
                <span aria-hidden="true">▶</span>
              </button>
              <p className="video-estado" role="status">
                {videoPedido
                  ? 'O vídeo explicativo está a ser preparado. Entretanto, os cinco passos acima mostram como se usa.'
                  : 'Vídeo explicativo em breve'}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="seccao-landing" aria-label="Três passos">
        <h2 className="titulo-seccao">Três passos e está a selar</h2>
        <div className="passos-grandes">
          {PASSOS.map((passo, i) => (
            <article className="passo-grande" key={passo.titulo}>
              <span className="passo-grande-numero">{i + 1}</span>
              <h3>{passo.titulo}</h3>
              <p>{passo.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="seccao-landing" aria-label="Recursos">
        <h2 className="titulo-seccao">Tudo o que o cartão precisa</h2>
        <p className="texto-seccao">Tudo o que precisas para selar visitas, sem complicações para ti nem para o cliente.</p>
        <div className="recursos">
          {RECURSOS.map((recurso) => (
            <article className="recurso" key={recurso.titulo}>
              <span className="recurso-pilula" aria-hidden="true" />
              <h3>{recurso.titulo}</h3>
              <p>{recurso.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="seccao-landing" aria-label="Para o cliente e para o negócio">
        <div className="dois-cartoes">
          <article className="cartao-publico">
            <h2>Para o cliente</h2>
            <p>
              Conta rápida, cartão sempre no telemóvel e QR pronto a mostrar. Vês quantos
              selos tens, quantos faltam e quando o prémio está pronto.
            </p>
            <button className="botao-principal" onClick={() => onComecar('cliente')}>
              {utilizador ? rotuloPainel : 'Criar a minha conta'}
            </button>
          </article>
          <article className="cartao-publico">
            <h2>Para o negócio</h2>
            <p>
              Cartão com a tua marca, registo de visita pelo código e lista de clientes
              com selos e prémios. Sem equipamento novo, só o telemóvel ou o computador da caixa.
            </p>
            <button className="botao-principal" onClick={() => onComecar('negocio')}>
              {utilizador ? rotuloPainel : 'Criar o cartão do negócio'}
            </button>
          </article>
        </div>
      </section>

      <section className="seccao-landing" aria-label="Segurança">
        <h2 className="titulo-seccao">Segurança sem letra pequena</h2>
        <ul className="seguranca">
          {SEGURANCA.map((item) => (
            <li key={item}><span className="visto" aria-hidden="true">✓</span><span>{item}</span></li>
          ))}
        </ul>
      </section>

      <section className="chamada-final">
        <h2>O próximo cliente fiel começa com um selo.</h2>
        <p>Cria o cartão do teu negócio hoje e vê os clientes a voltar pelo prémio.</p>
        <button className="botao-principal" onClick={() => onComecar('negocio')}>
          {utilizador ? rotuloPainel : 'Criar o cartão do meu negócio'}
        </button>
        {!utilizador && (
          <button className="link-laranja" onClick={onEntrar}>Já tenho conta, quero entrar</button>
        )}
      </section>
      <ChatDuvidas />
    </main>
  );
}
