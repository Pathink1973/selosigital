import { useState } from 'react';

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
  categoria: string;
  premio: string;
  total: number;
  selos: number;
  classe: string;
}

const CARTOES_DEMO: CartaoDemo[] = [
  { nome: 'Café da Praça', categoria: 'Café de bairro', premio: 'Um café grátis', total: 8, selos: 5, classe: 'demo-laranja' },
  { nome: 'Barbearia do Largo', categoria: 'Barbearia', premio: 'Um corte grátis', total: 10, selos: 7, classe: 'demo-verde' },
  { nome: 'Padaria Trigo Dourado', categoria: 'Padaria', premio: 'Um pão de mistura grátis', total: 6, selos: 3, classe: 'demo-azul' },
  { nome: 'Restaurante Maré Alta', categoria: 'Restaurante', premio: 'Uma sobremesa grátis', total: 8, selos: 6, classe: 'demo-rosa' },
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

function CartaoDemoVista({ cartao, expandido }: { cartao: CartaoDemo; expandido: boolean }) {
  return (
    <div className={`cartao-demo ${cartao.classe} ${expandido ? 'expandido' : ''}`}>
      <div className="cartao-demo-topo">
        <div>
          <strong>{cartao.nome}</strong>
          <span>{cartao.categoria}</span>
        </div>
        <span className="cartao-demo-selo" aria-hidden="true">✓</span>
      </div>
      {expandido && (
        <>
          <p className="cartao-demo-premio">{cartao.total} selos valem: {cartao.premio.toLowerCase()}</p>
          <div className="selos" aria-label={`${cartao.selos} de ${cartao.total} selos`}>
            {Array.from({ length: cartao.total }, (_, i) => (
              <div key={i} className={i < cartao.selos ? 'selo cheio' : 'selo'}>{i < cartao.selos ? '✓' : i + 1}</div>
            ))}
          </div>
          <p className="cartao-demo-progresso">
            {cartao.selos} de {cartao.total} selos. Faltam {cartao.total - cartao.selos} para o prémio.
          </p>
        </>
      )}
    </div>
  );
}

export default function Landing({ utilizador, rotuloPainel, onComecar, onEntrar }: Props) {
  const [demoAtivo, setDemoAtivo] = useState(0);
  const [videoPedido, setVideoPedido] = useState(false);
  const ordenados = [CARTOES_DEMO[demoAtivo], ...CARTOES_DEMO.filter((_, i) => i !== demoAtivo)];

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
          <div className="telemovel-demo" aria-label="Demonstração de cartões de fidelidade no telemóvel">
            <div className="ilha" aria-hidden="true" />
            <p className="demo-nota">Demonstração, negócios fictícios</p>
            <p className="demo-saudacao">Olá, Maria Sousa</p>
            <div className="pilha-cartoes">
              {ordenados.map((cartao, posicao) => (
                <button
                  key={cartao.nome}
                  type="button"
                  className={`pilha-item posicao-${posicao}`}
                  onClick={() => setDemoAtivo(CARTOES_DEMO.indexOf(cartao))}
                  aria-label={`Ver cartão de demonstração ${cartao.nome}`}
                  aria-pressed={posicao === 0}
                >
                  <CartaoDemoVista cartao={cartao} expandido={posicao === 0} />
                </button>
              ))}
            </div>
            <p className="demo-dica">Toca num cartão para o veres de perto</p>
          </div>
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
    </main>
  );
}
