import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { User } from '@supabase/supabase-js';
import {
  supabase,
  Business,
  Customer,
  CardWithBusiness,
  CardWithCustomer,
  PromoCode,
  StampEvent,
  CodigoResgateGerado,
  ResultadoCodigoResgate,
} from './supabase';
import { extrairCodigoCartao, extrairCodigoCliente, extrairCodigoNegocio, formatarCodigoResgate, gerarCodigo, linkAdesao, linkCartao, negocioCorrespondeProcura, normalizarCodigoNegocio, normalizarCodigoResgate, ordenarNegocios, resolverTema, resumirAnalise, resumirDetalheCliente, somarSelo, textoConfirmacaoSelo, textoMediaVisitas, textoTempoRestante, textoUltimaVisita, traduzirErro, validarCodigoNegocio, validarCodigoPromocional, validarEmail, type ConfirmacaoSelo, type Tema } from './logica';
import LeitorQR from './LeitorQR';
import Landing from './Landing';

type Vista = 'inicio' | 'conta' | 'painel';
type Papel = 'cliente' | 'negocio';

const CATEGORIAS = ['Café de bairro', 'Barbearia', 'Restaurante', 'Hamburgueria', 'Padaria', 'Loja local', 'Outro negócio local'];

interface Mensagem { texto: string; tipo: 'ok' | 'erro' | 'info' }

function formatarDataLisboa(iso: string | null | undefined): string {
  if (!iso) return 'data não registada';
  return new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Europe/Lisbon', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(iso));
}

function formatarDataHoraLisboa(iso: string): string {
  return new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Europe/Lisbon', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));
}

function IconeTaca({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M8 21h8" />
      <path d="M12 17v4" />
      <path d="M7 4h10v6a5 5 0 0 1-10 0V4z" />
      <path d="M7 6H4a1 1 0 0 0-1 1c0 2.2 1.8 4 4 4" />
      <path d="M17 6h3a1 1 0 0 1 1 1c0 2.2-1.8 4-4 4" />
    </svg>
  );
}

function IconeCheck({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function IconeNfc({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6 8.32a7.43 7.43 0 0 1 0 7.36" />
      <path d="M9.46 6.21a11.76 11.76 0 0 1 0 11.58" />
      <path d="M12.91 4.1a15.91 15.91 0 0 1 .01 15.8" />
      <path d="M16.37 2a20.12 20.12 0 0 1 0 20" />
    </svg>
  );
}

function IconeCopiar({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CartaoSelos({ negocio, selos, premios }: { negocio: Business; selos: number; premios: number }) {
  const total = negocio.stamps_needed;
  const premioPronto = premios > 0;
  // Cartao completo por reclamar mostra todos os selos com check.
  // So depois do resgate confirmado e que o cartao recomecca vazio.
  const mostrados = premioPronto ? total : Math.min(selos, total);
  return (
    <div className="cartao-selos">
      <div className="negocio">{negocio.name}</div>
      <div className="recompensa">{total} selos valem: {negocio.reward.toLowerCase()}</div>
      {premioPronto && (
        <div className="faixa-premio" role="status">
          <IconeTaca className="faixa-premio-taca" />
          <div>
            <strong>Já podes reclamar a tua oferta</strong>
            <span>
              {negocio.reward}
              {premios > 1 ? ` (${premios} prémios prontos)` : ''}. Gera o código para reclamar e mostra-o na caixa.
            </span>
          </div>
        </div>
      )}
      <div
        className="selos"
        style={{ gridTemplateColumns: `repeat(${Math.min(total, 5)}, 1fr)` }}
        aria-label={premioPronto
          ? `Cartão completo, ${total} de ${total} selos. Prémio pronto para reclamar`
          : `${selos} de ${total} selos`}
      >
        {Array.from({ length: total }, (_, i) => {
          const ultimo = i === total - 1;
          if (ultimo) {
            return (
              <div
                key={i}
                className={premioPronto || i < mostrados ? 'selo taca taca-pronta' : 'selo taca'}
                title={premioPronto ? 'Prémio pronto para reclamar' : 'Último selo, a oferta'}
              >
                <IconeTaca className="selo-taca-icone" />
                {(premioPronto || i < mostrados) && <IconeCheck className="selo-taca-check" />}
              </div>
            );
          }
          return (
            <div key={i} className={i < mostrados ? 'selo cheio' : 'selo'}>
              {i < mostrados ? <IconeCheck className="selo-check-icone" /> : i + 1}
            </div>
          );
        })}
      </div>
      <div className="progresso">
        {premioPronto
          ? selos === 0
            ? 'Cartão completo. Reclama a tua oferta na caixa.'
            : `Cartão completo por reclamar. Já tens ${selos} ${selos === 1 ? 'selo' : 'selos'} para a próxima oferta.`
          : selos === 0
            ? 'Cartão novo. O primeiro selo está à espera.'
            : `Faltam ${total - selos} ${total - selos === 1 ? 'selo' : 'selos'}.`}
      </div>
    </div>
  );
}


function ResgateCliente({ cartao, gerado, agora, ocupado, onGerar }: {
  cartao: CardWithBusiness;
  gerado?: CodigoResgateGerado;
  agora: number;
  ocupado: boolean;
  onGerar: (cartao: CardWithBusiness) => void;
}) {
  if (cartao.rewards_ready < 1) return null;
  const restantes = gerado ? (Date.parse(gerado.expira_em) - agora) / 1000 : 0;
  return (
    <div className="resgate-cliente">
      {gerado && restantes > 0 ? (
        <>
          <p className="resgate-etiqueta">Mostra este código na caixa</p>
          <p className="resgate-codigo" aria-label={`Código de resgate ${formatarCodigoResgate(gerado.codigo)}`}>
            {formatarCodigoResgate(gerado.codigo)}
          </p>
          <p className="resgate-tempo" role="timer">
            Válido por mais {textoTempoRestante(restantes)}. Só pode ser usado uma vez.
          </p>
          <button className="botao secundario" type="button" disabled={ocupado}
            onClick={() => onGerar(cartao)}>
            Gerar código novo
          </button>
          <p className="resgate-nota">Gerar um código novo invalida o anterior.</p>
        </>
      ) : (
        <>
          {gerado && <p className="resgate-tempo">O código anterior expirou. Gera um novo na caixa.</p>}
          <button className="botao laranja" type="button" disabled={ocupado}
            onClick={() => onGerar(cartao)}>
            Gerar código para reclamar
          </button>
          <p className="resgate-nota">Código de 8 dígitos, válido 10 minutos e de uso único.</p>
        </>
      )}
    </div>
  );
}

function ConfirmacaoApagarCartao({ cartao, ocupado, onConfirmar, onCancelar }: {
  cartao: CardWithBusiness;
  ocupado: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const nomeNegocio = cartao.businesses?.name || 'negócio';
  return (
    <div className="confirmacao" role="alertdialog" aria-label={`Confirmar apagar cartão do ${nomeNegocio}`}>
      <p>
        Apagar o cartão do <strong>{nomeNegocio}</strong>? Perdes os{' '}
        {cartao.stamps} {cartao.stamps === 1 ? 'selo' : 'selos'}
        {cartao.rewards_ready > 0
          ? ` e ${cartao.rewards_ready} ${cartao.rewards_ready === 1 ? 'prémio pronto' : 'prémios prontos'}`
          : ''} deste negócio. A tua conta não é apagada e podes aderir
        outra vez a zero quando quiseres.
      </p>
      <div className="acoes">
        <button className="botao perigo pequeno" disabled={ocupado} onClick={onConfirmar}>
          Sim, apagar cartão
        </button>
        <button className="botao secundario pequeno" disabled={ocupado} onClick={onCancelar}>
          Manter cartão
        </button>
      </div>
    </div>
  );
}

export default function App() {
  // O script inicial do index.html ja resolveu o tema antes da pintura.
  const [tema, setTema] = useState<Tema>(() => {
    const inicial = document.documentElement.dataset.tema;
    if (inicial === 'claro' || inicial === 'escuro') return inicial;
    return resolverTema(
      window.localStorage.getItem('selo-digital-tema'),
      window.matchMedia('(prefers-color-scheme: light)').matches,
    );
  });
  // Codigo vindo do QR do negocio: ?codigo=... preenche a adesao do cliente
  // e fica guardado na sessao do separador ate aderir, mesmo com registo pelo meio.
  const [codigoDoLink] = useState<string>(() => {
    const daUrl = extrairCodigoNegocio(window.location.search);
    if (daUrl) {
      try { window.sessionStorage.setItem('selo-digital-codigo-adesao', daUrl); } catch { /* sem armazenamento */ }
      return daUrl;
    }
    try { return window.sessionStorage.getItem('selo-digital-codigo-adesao') || ''; } catch { return ''; }
  });
  const [, setRecuperacao] = useState<boolean>(() =>
    window.location.hash.includes('type=recovery'));
  // Link «o meu cartao» do autocolante NFC junto a caixa: ?cartao=CODIGO.
  // Fica guardado na sessao do separador ate o cliente entrar.
  const [codigoCartaoLink] = useState<string>(() => {
    const daUrl = extrairCodigoCartao(window.location.search);
    if (daUrl) {
      try { window.sessionStorage.setItem('selo-digital-codigo-cartao', daUrl); } catch { /* sem armazenamento */ }
      return daUrl;
    }
    try { return window.sessionStorage.getItem('selo-digital-codigo-cartao') || ''; } catch { return ''; }
  });
  const [vista, setVista] = useState<Vista>(() => {
    const hash = window.location.hash;
    const params = new URLSearchParams(window.location.search);
    if (hash.includes('type=recovery') || hash.includes('error=') || params.get('recuperar') === '1') return 'conta';
    return codigoDoLink || codigoCartaoLink ? 'conta' : 'inicio';
  });
  const [mensagem, setMensagem] = useState<Mensagem | null>(null);
  const [instalar, setInstalar] = useState<Event | null>(null);
  const [aCarregar, setACarregar] = useState(true);
  const [ocupado, setOcupado] = useState(false);

  const [utilizador, setUtilizador] = useState<User | null>(null);
  const [cliente, setCliente] = useState<Customer | null>(null);
  const [negocio, setNegocio] = useState<Business | null>(null);
  const [meusCartoes, setMeusCartoes] = useState<CardWithBusiness[]>([]);
  const [negocios, setNegocios] = useState<Business[]>([]);
  const [clientesNegocio, setClientesNegocio] = useState<CardWithCustomer[]>([]);
  const [qr, setQr] = useState('');
  const [qrNegocio, setQrNegocio] = useState('');
  const [leitorAberto, setLeitorAberto] = useState(false);
  const [codigosPromo, setCodigosPromo] = useState<PromoCode[]>([]);
  const [codigosIndisponiveis, setCodigosIndisponiveis] = useState(false);
  const [novoCodigoPromo, setNovoCodigoPromo] = useState('');
  const [codigoQR, setCodigoQR] = useState('');
  const [cartaoParaApagar, setCartaoParaApagar] = useState<string | null>(null);
  const [cartaoParaApagarLista, setCartaoParaApagarLista] = useState<string | null>(null);
  const [procuraNegocios, setProcuraNegocios] = useState('');
  const [confirmacaoVisita, setConfirmacaoVisita] = useState<ConfirmacaoSelo | null>(null);
  const [codigoParaRemover, setCodigoParaRemover] = useState<string | null>(null);
  const [eventosNegocio, setEventosNegocio] = useState<StampEvent[]>([]);
  const [analiseIndisponivel, setAnaliseIndisponivel] = useState(false);
  const [codigosResgate, setCodigosResgate] = useState<Record<string, CodigoResgateGerado>>({});
  const [agora, setAgora] = useState(() => Date.now());
  const [codigoResgateValidar, setCodigoResgateValidar] = useState('');
  const [resultadoResgate, setResultadoResgate] = useState<ResultadoCodigoResgate | null>(null);
  const [confirmacaoResgate, setConfirmacaoResgate] = useState<string | null>(null);
  const [clienteDetalheId, setClienteDetalheId] = useState<string | null>(null);
  const [negocioFocado, setNegocioFocado] = useState<Business | null>(null);
  const [linkCopiado, setLinkCopiado] = useState<string | null>(null);
  const [confirmarApagarCliente, setConfirmarApagarCliente] = useState(false);

  // Formulario de conta
  const [modoConta, setModoConta] = useState<'entrar' | 'criar' | 'recuperar' | 'nova-passe'>(() => {
    if (window.location.hash.includes('type=recovery')) return 'nova-passe';
    const params = new URLSearchParams(window.location.search);
    if (params.get('recuperar') === '1' || window.location.hash.includes('error=')) return 'recuperar';
    if (extrairCodigoCartao(window.location.search)) return 'entrar';
    return 'criar';
  });
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [novaPalavraPasse, setNovaPalavraPasse] = useState('');
  const [papel, setPapel] = useState<Papel>('cliente');
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS[0]);
  const [selosNecessarios, setSelosNecessarios] = useState(8);
  const [premio, setPremio] = useState('Um café grátis');
  const [codigoNegocio, setCodigoNegocio] = useState('');
  const [codigoAdesao, setCodigoAdesao] = useState(codigoDoLink);
  const [email, setEmail] = useState('');
  const [palavraPasse, setPalavraPasse] = useState('');

  // Edicao do negocio e registo de visita
  const [edicao, setEdicao] = useState({ name: '', category: CATEGORIAS[0], stamps_needed: 8, reward: '', promo_code: '' });
  const [codigoVisita, setCodigoVisita] = useState('');

  useEffect(() => {
    if (Object.keys(codigosResgate).length === 0) return;
    const temporizador = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(temporizador);
  }, [codigosResgate]);

  const dizer = useCallback((texto: string, tipo: Mensagem['tipo']) => setMensagem({ texto, tipo }), []);

  // Aplica o tema a pagina inteira e a barra do navegador.
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
    document.documentElement.style.background = tema === 'claro' ? '#fff8f0' : '#0a0a0b';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tema === 'claro' ? '#fff8f0' : '#0a0a0b');
  }, [tema]);

  // Sem escolha guardada, acompanha mudancas do tema do sistema.
  useEffect(() => {
    const consulta = window.matchMedia('(prefers-color-scheme: light)');
    const ouvinte = (e: MediaQueryListEvent) => {
      if (!window.localStorage.getItem('selo-digital-tema')) {
        setTema(e.matches ? 'claro' : 'escuro');
      }
    };
    consulta.addEventListener('change', ouvinte);
    return () => consulta.removeEventListener('change', ouvinte);
  }, []);

  const alternarTema = () => {
    const seguinte: Tema = tema === 'escuro' ? 'claro' : 'escuro';
    setTema(seguinte);
    try {
      window.localStorage.setItem('selo-digital-tema', seguinte);
    } catch {
      // Sem armazenamento disponivel, o tema vale so para esta visita.
    }
  };

  useEffect(() => {
    if (window.location.hash.includes('error=')) {
      dizer('Este link de recuperação já não é válido ou expirou. Pede um novo email abaixo.', 'erro');
      window.history.replaceState(null, '', window.location.pathname);
    } else if (window.location.hash.includes('type=recovery')) {
      dizer('Link confirmado. Escolhe a tua nova palavra-passe.', 'info');
    } else if (codigoCartaoLink) {
      dizer('Entra na tua conta de cliente e o teu cartão aparece logo, com o QR pronto para a caixa.', 'info');
    } else if (codigoDoLink) {
      dizer(`Código ${codigoDoLink} guardado. Entra ou cria conta de cliente e adere sem escrever o código.`, 'info');
    }
    // So na abertura da pagina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (utilizador && (cliente || negocio) && vista === 'conta' && modoConta !== 'nova-passe') setVista('painel');
  }, [utilizador, cliente, negocio, vista, modoConta]);

  useEffect(() => {
    const ouvinte = (e: Event) => { e.preventDefault(); setInstalar(e); };
    window.addEventListener('beforeinstallprompt', ouvinte);
    return () => window.removeEventListener('beforeinstallprompt', ouvinte);
  }, []);

  const carregarNegocios = useCallback(async () => {
    const { data } = await supabase.from('businesses').select('*').order('created_at');
    setNegocios((data as Business[]) || []);
  }, []);

  const carregarPainel = useCallback(async (cli: Customer | null, neg: Business | null) => {
    if (cli) {
      const { data } = await supabase
        .from('cards')
        .select('*, businesses(*)')
        .eq('customer_id', cli.id)
        .order('updated_at', { ascending: false });
      setMeusCartoes((data as CardWithBusiness[]) || []);
      await carregarNegocios();
    }
    if (neg) {
      const { data } = await supabase
        .from('cards')
        .select('*, customers(display_name, code, created_at)')
        .eq('business_id', neg.id)
        .order('updated_at', { ascending: false });
      const cartoes = (data as CardWithCustomer[]) || [];
      setClientesNegocio(cartoes);
      if (cartoes.length === 0) {
        setEventosNegocio([]);
        setAnaliseIndisponivel(false);
      } else {
        const { data: eventos, error: erroEventos } = await supabase
          .from('stamp_events')
          .select('card_id, kind, created_at')
          .in('card_id', cartoes.map((c) => c.id))
          .order('created_at');
        if (erroEventos) {
          setEventosNegocio([]);
          setAnaliseIndisponivel(true);
        } else {
          setEventosNegocio((eventos as StampEvent[]) || []);
          setAnaliseIndisponivel(false);
        }
      }
      const { data: promos, error: erroPromos } = await supabase
        .from('promo_codes')
        .select('*')
        .eq('business_id', neg.id)
        .order('created_at');
      if (erroPromos) {
        setCodigosPromo([]);
        setCodigosIndisponiveis(true);
      } else {
        setCodigosPromo((promos as PromoCode[]) || []);
        setCodigosIndisponiveis(false);
      }
    }
  }, [carregarNegocios]);

  // Garante o perfil (cliente ou negocio) a partir dos dados do registo.
  // Necessario quando a confirmacao por email adia a primeira sessao.
  const garantirPerfil = useCallback(async (user: User): Promise<{ cli: Customer | null; neg: Business | null }> => {
    const { data: cliExistente } = await supabase.from('customers').select('*').eq('user_id', user.id).maybeSingle();
    if (cliExistente) return { cli: cliExistente as Customer, neg: null };
    const { data: negExistente } = await supabase.from('businesses').select('*').eq('owner_id', user.id).maybeSingle();
    if (negExistente) return { cli: null, neg: negExistente as Business };

    const meta = user.user_metadata || {};
    if (meta.papel === 'negocio') {
      const codigoMeta = normalizarCodigoNegocio(String(meta.codigoNegocio || ''));
      const { data, error } = await supabase.from('businesses').insert({
        owner_id: user.id,
        name: String(meta.nome || 'O meu negócio').slice(0, 80),
        category: String(meta.categoria || CATEGORIAS[0]),
        stamps_needed: Math.min(30, Math.max(2, Number(meta.selos) || 8)),
        reward: String(meta.premio || 'Uma recompensa').slice(0, 80),
        promo_code: validarCodigoNegocio(codigoMeta) ? null : codigoMeta,
      }).select().single();
      if (error) {
        if (error.code === '23505') throw new Error('Esse código de negócio já está a ser usado. Escolhe outro código.');
        throw error;
      }
      return { cli: null, neg: data as Business };
    }
    if (meta.papel === 'cliente') {
      const nomeCliente = String(meta.nome || 'Cliente').slice(0, 80);
      for (let tentativa = 0; tentativa < 6; tentativa++) {
        const { data, error } = await supabase.from('customers').insert({
          user_id: user.id,
          display_name: nomeCliente,
          code: gerarCodigo(nomeCliente),
        }).select().single();
        if (!error) return { cli: data as Customer, neg: null };
        if (error.code !== '23505') throw error;
      }
      throw new Error('Não foi possível gerar um código único. Tenta entrar outra vez.');
    }
    return { cli: null, neg: null };
  }, []);

  const aplicarSessao = useCallback(async (user: User | null) => {
    setUtilizador(user);
    if (!user) {
      setCliente(null);
      setNegocio(null);
      setMeusCartoes([]);
      setClientesNegocio([]);
      setCodigosPromo([]);
      setEventosNegocio([]);
      setCodigosResgate({});
      setResultadoResgate(null);
      setConfirmacaoResgate(null);
      setClienteDetalheId(null);
      setACarregar(false);
      return;
    }
    try {
      const { cli, neg } = await garantirPerfil(user);
      setCliente(cli);
      setNegocio(neg);
      if (neg) setEdicao({ name: neg.name, category: neg.category, stamps_needed: neg.stamps_needed, reward: neg.reward, promo_code: neg.promo_code || '' });
      await carregarPainel(cli, neg);
    } catch (e) {
      dizer(e instanceof Error ? e.message : 'Não foi possível carregar a tua conta.', 'erro');
    }
    setACarregar(false);
  }, [garantirPerfil, carregarPainel, dizer]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => aplicarSessao(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (evento === 'PASSWORD_RECOVERY') {
        setRecuperacao(true);
        setModoConta('nova-passe');
        setVista('conta');
      }
      aplicarSessao(sessao?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [aplicarSessao]);

  useEffect(() => {
    if (!cliente) { setQr(''); return; }
    QRCode.toDataURL(cliente.code, { width: 336, margin: 1, color: { dark: '#431407', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [cliente]);

  const [qrGrande, setQrGrande] = useState('');
  useEffect(() => {
    if (!cliente) { setQrGrande(''); return; }
    QRCode.toDataURL(cliente.code, { width: 560, margin: 1, color: { dark: '#431407', light: '#ffffff' } })
      .then(setQrGrande)
      .catch(() => setQrGrande(''));
  }, [cliente]);

  const codigoSelecionadoQR = codigoQR || negocio?.promo_code || '';

  useEffect(() => {
    if (!codigoSelecionadoQR) { setQrNegocio(''); return; }
    QRCode.toDataURL(linkAdesao(codigoSelecionadoQR, window.location.origin),
      { width: 420, margin: 1, color: { dark: '#1c1917', light: '#ffffff' } })
      .then(setQrNegocio)
      .catch(() => setQrNegocio(''));
  }, [codigoSelecionadoQR]);

  const criarConta = async () => {
    if (nome.trim().length < 2) return dizer(papel === 'cliente' ? 'Escreve o teu nome.' : 'Escreve o nome do negócio.', 'erro');
    const erroEmail = validarEmail(email);
    if (erroEmail) return dizer(erroEmail, 'erro');
    if (palavraPasse.length < 6) return dizer('A palavra-passe precisa de pelo menos 6 caracteres.', 'erro');
    const codigoNormalizado = normalizarCodigoNegocio(codigoNegocio);
    if (papel === 'negocio') {
      const erroCodigo = validarCodigoNegocio(codigoNormalizado);
      if (erroCodigo) return dizer(erroCodigo, 'erro');
      setOcupado(true);
      const { data: codigoExistente } = await supabase.from('businesses')
        .select('id').eq('promo_code', codigoNormalizado).maybeSingle();
      const { data: emUso } = codigoExistente
        ? { data: true }
        : await supabase.rpc('codigo_em_uso', { codigo: codigoNormalizado });
      if (codigoExistente || emUso) {
        setOcupado(false);
        return dizer('Esse código de negócio já está a ser usado. Escolhe outro código.', 'erro');
      }
    } else {
      setOcupado(true);
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password: palavraPasse,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          papel,
          nome: nome.trim(),
          categoria,
          selos: selosNecessarios,
          premio: premio.trim(),
          codigoNegocio: papel === 'negocio' ? codigoNormalizado : '',
        },
      },
    });
    setOcupado(false);
    if (error) {
      if (traduzirErro(error.message).startsWith('Já existe')) setModoConta('entrar');
      return dizer(traduzirErro(error.message), 'erro');
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setModoConta('entrar');
      return dizer('Já existe uma conta com este email. Entra com a tua palavra-passe, ou recupera a palavra-passe se a esqueceste.', 'erro');
    }
    if (data.session?.user) {
      dizer('Conta criada. Bem-vindo ao Selo Digital.', 'ok');
      setVista('painel');
    } else {
      setModoConta('entrar');
      dizer('Conta criada. Entra aqui com o teu email e a tua palavra-passe.', 'info');
    }
  };

  const entrar = async () => {
    const erroEmail = validarEmail(email);
    if (erroEmail) return dizer(erroEmail, 'erro');
    if (!palavraPasse) return dizer('Escreve a tua palavra-passe.', 'erro');
    setOcupado(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: palavraPasse });
    setOcupado(false);
    if (error) return dizer(traduzirErro(error.message), 'erro');
    dizer('Sessão iniciada. Bem-vindo de volta.', 'ok');
    setVista('painel');
  };

  const pedirRecuperacao = async () => {
    const erroEmail = validarEmail(email);
    if (erroEmail) return dizer(erroEmail, 'erro');
    setOcupado(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/?recuperar=1`,
    });
    setOcupado(false);
    if (error) return dizer(traduzirErro(error.message), 'erro');
    dizer('Se existir uma conta com este email, enviámos um link para criares uma nova palavra-passe. Vê a caixa de entrada e também o spam.', 'ok');
  };

  const guardarNovaPalavraPasse = async () => {
    if (novaPalavraPasse.length < 6) return dizer('A nova palavra-passe precisa de pelo menos 6 caracteres.', 'erro');
    setOcupado(true);
    const { error } = await supabase.auth.updateUser({ password: novaPalavraPasse });
    setOcupado(false);
    if (error) return dizer(traduzirErro(error.message), 'erro');
    setNovaPalavraPasse('');
    setPalavraPasse('');
    setRecuperacao(false);
    setModoConta('entrar');
    window.history.replaceState(null, '', window.location.pathname);
    dizer('Palavra-passe alterada. Já estás dentro da tua conta.', 'ok');
    setVista('painel');
  };

  const sair = async () => {
    await supabase.auth.signOut();
    setPalavraPasse('');
    setNovaPalavraPasse('');
    setRecuperacao(false);
    setModoConta('entrar');
    setVista('inicio');
    dizer('Sessão terminada.', 'info');
  };

  const aderir = async (neg: Business) => {
    if (!cliente) return;
    setOcupado(true);
    const { error } = await supabase.from('cards').insert({
      business_id: neg.id, customer_id: cliente.id, stamps: 0, rewards_ready: 0,
    });
    setOcupado(false);
    if (error) return dizer('Não foi possível aderir. Talvez já tenhas cartão neste negócio.', 'erro');
    try { window.sessionStorage.removeItem('selo-digital-codigo-adesao'); } catch { /* sem armazenamento */ }
    setCodigoAdesao('');
    dizer(`Cartão do ${neg.name} ativo. Mostra o teu QR em cada visita.`, 'ok');
    await carregarPainel(cliente, null);
  };

  const resolverNegocioPorCodigo = useCallback(async (codigo: string): Promise<Business | null> => {
    const { data } = await supabase.from('businesses')
      .select('*').eq('promo_code', codigo).maybeSingle();
    if (data) return data as Business;
    const { data: validado } = await supabase.rpc('validar_codigo_adesao', { codigo });
    const businessId = Array.isArray(validado) && validado[0]?.business_id;
    if (!businessId) return null;
    const { data: porPromo } = await supabase.from('businesses')
      .select('*').eq('id', businessId).maybeSingle();
    return (porPromo as Business) || null;
  }, []);

  const aderirPorCodigo = async () => {
    if (!cliente) return;
    const codigo = normalizarCodigoNegocio(codigoAdesao);
    const erroCodigo = validarCodigoNegocio(codigo);
    if (erroCodigo) return dizer('Escreve o código completo do negócio.', 'erro');
    setOcupado(true);
    const { data, error } = await supabase.from('businesses')
      .select('*').eq('promo_code', codigo).maybeSingle();
    let neg = (data as Business) || null;
    if (!error && !neg) {
      const { data: validado } = await supabase.rpc('validar_codigo_adesao', { codigo });
      const businessId = Array.isArray(validado) && validado[0]?.business_id;
      if (businessId) {
        const { data: porPromo } = await supabase.from('businesses')
          .select('*').eq('id', businessId).maybeSingle();
        neg = (porPromo as Business) || null;
      }
    }
    setOcupado(false);
    if (error || !neg) return dizer('Não encontrámos um negócio com esse código ativo. Confirma o código e tenta outra vez.', 'erro');
    if (idsComCartao.has(neg.id)) return dizer(`Já tens cartão no ${neg.name}.`, 'info');
    setCodigoAdesao('');
    await aderir(neg);
  };

  // Links do QR e dos autocolantes NFC, com sessao de cliente:
  // adesao adere ou mostra o cartao, cartao mostra o QR grande ou oferece aderir.
  const [linkTratado, setLinkTratado] = useState(false);
  useEffect(() => {
    if (linkTratado || aCarregar || !cliente) return;
    const codigo = codigoCartaoLink || codigoDoLink;
    if (!codigo) return;
    setLinkTratado(true);
    void (async () => {
      const neg = await resolverNegocioPorCodigo(codigo);
      if (!neg) {
        dizer('Não encontrámos um negócio com esse código ativo. Confirma o autocolante ou o QR e tenta outra vez.', 'erro');
        return;
      }
      setNegocioFocado(neg);
      setVista('painel');
      const jaTem = meusCartoes.some((c) => c.business_id === neg.id);
      if (jaTem) {
        dizer(`O teu cartão do ${neg.name} está aqui. Mostra o QR na caixa.`, 'ok');
        try {
          window.sessionStorage.removeItem('selo-digital-codigo-cartao');
          window.sessionStorage.removeItem('selo-digital-codigo-adesao');
        } catch { /* sem armazenamento */ }
        return;
      }
      if (codigoCartaoLink) {
        dizer(`Ainda não tens cartão no ${neg.name}. Adere aqui e o QR fica pronto para a caixa.`, 'info');
        return;
      }
      await aderir(neg);
      try { window.sessionStorage.removeItem('selo-digital-codigo-cartao'); } catch { /* sem armazenamento */ }
    })();
    // meusCartoes lido no momento da resolucao, uma so vez por abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkTratado, aCarregar, cliente]);

  const copiarLink = async (link: string, etiqueta: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setLinkCopiado(etiqueta);
      dizer('Link copiado. Cola-o na app de gravação NFC.', 'ok');
    } catch {
      dizer('Não foi possível copiar automaticamente. Toca no link, seleciona e copia à mão.', 'erro');
    }
  };

  const guardarNegocio = async () => {
    if (!negocio) return;
    if (edicao.name.trim().length < 2) return dizer('Escreve o nome do negócio.', 'erro');
    const codigoNormalizado = normalizarCodigoNegocio(edicao.promo_code);
    const erroCodigo = validarCodigoNegocio(codigoNormalizado);
    if (erroCodigo) return dizer(erroCodigo, 'erro');
    if (codigosPromo.some((c) => c.code === codigoNormalizado)) {
      return dizer('Esse código já é um código promocional teu. Remove-o primeiro ou escolhe outro código principal.', 'erro');
    }
    setOcupado(true);
    const { data, error } = await supabase.from('businesses').update({
      name: edicao.name.trim(),
      category: edicao.category,
      stamps_needed: Math.min(30, Math.max(2, edicao.stamps_needed || 8)),
      reward: edicao.reward.trim() || 'Uma recompensa',
      promo_code: codigoNormalizado,
    }).eq('id', negocio.id).select().single();
    setOcupado(false);
    if (error) {
      return dizer(error.code === '23505'
        ? 'Esse código de negócio já está a ser usado. Escolhe outro código.'
        : 'Não foi possível guardar. Tenta outra vez.', 'erro');
    }
    setNegocio(data as Business);
    dizer('Cartão do negócio guardado.', 'ok');
  };

  const somarSeloCartao = async (cartao: CardWithCustomer) => {
    if (!negocio) return;
    const seguinte = somarSelo(cartao.stamps, cartao.rewards_ready, negocio.stamps_needed);
    const { error } = await supabase.from('cards').update({
      stamps: seguinte.stamps,
      rewards_ready: seguinte.rewards_ready,
      updated_at: new Date().toISOString(),
    }).eq('id', cartao.id);
    if (error) return dizer('Não foi possível registar o selo.', 'erro');
    await supabase.from('stamp_events').insert({ card_id: cartao.id, kind: 'stamp' });
    const nomeCliente = cartao.customers?.display_name || 'Cliente';
    setConfirmacaoVisita(textoConfirmacaoSelo(nomeCliente, seguinte, negocio.stamps_needed, negocio.reward));
    try { navigator.vibrate?.(60); } catch { /* sem vibracao neste aparelho */ }
    dizer(
      seguinte.completou
        ? `Cartão completo. ${nomeCliente} ganhou: ${negocio.reward}. Tem ${seguinte.rewards_ready} prémio(s) pronto(s) por reclamar, com o cartão completo a mostrar todos os selos.`
        : `Selo registado para ${nomeCliente}. Agora tem ${seguinte.stamps} de ${negocio.stamps_needed} selos. Faltam ${negocio.stamps_needed - seguinte.stamps}.`,
      'ok',
    );
    await carregarPainel(null, negocio);
  };

  const registarVisita = async (codigoBruto?: string) => {
    if (!negocio) return;
    setConfirmacaoVisita(null);
    const codigo = (codigoBruto ?? codigoVisita).trim().toUpperCase();
    if (codigo.length < 6) return dizer('Escreve o código completo do cliente.', 'erro');
    setOcupado(true);
    const { data: cli } = await supabase.from('customers').select('*').eq('code', codigo).maybeSingle();
    if (!cli) {
      setOcupado(false);
      return dizer('Cliente não encontrado, ou ainda não aderiu ao teu cartão na app. Pede-lhe para aderir primeiro, com o teu QR de adesão ou o teu código, e mostrar depois o QR dele.', 'erro');
    }
    const clienteEncontrado = cli as Customer;
    const { data: cartaoExistente } = await supabase.from('cards').select('*, customers(display_name, code)')
      .eq('business_id', negocio.id).eq('customer_id', clienteEncontrado.id).maybeSingle();
    let cartao = cartaoExistente as CardWithCustomer | null;
    if (!cartao) {
      const { data: novo, error } = await supabase.from('cards').insert({
        business_id: negocio.id, customer_id: clienteEncontrado.id, stamps: 0, rewards_ready: 0,
      }).select('*, customers(display_name, code)').single();
      if (error) {
        setOcupado(false);
        return dizer('Não foi possível criar o cartão deste cliente.', 'erro');
      }
      cartao = novo as CardWithCustomer;
    }
    setOcupado(false);
    setCodigoVisita('');
    await somarSeloCartao(cartao);
  };

  const aoLerQRCliente = (texto: string) => {
    setLeitorAberto(false);
    const codigo = extrairCodigoCliente(texto);
    if (!codigo) {
      dizer('QR não reconhecido como cartão de cliente do Selo Digital. Tenta outra vez, ou escreve o código à mão.', 'erro');
      return;
    }
    setCodigoVisita(codigo);
    void registarVisita(codigo);
  };

  // Cartaz para montra e balcao: nome, QR de adesao e codigo legivel.
  const descarregarCartaz = async () => {
    if (!negocio || !codigoSelecionadoQR) return;
    const link = linkAdesao(codigoSelecionadoQR, window.location.origin);
    const qrUrl = await QRCode.toDataURL(link, { width: 760, margin: 1, color: { dark: '#1c1917', light: '#ffffff' } });
    const imagem = new Image();
    await new Promise<void>((resolve, reject) => {
      imagem.onload = () => resolve();
      imagem.onerror = () => reject(new Error('qr'));
      imagem.src = qrUrl;
    });
    const tela = document.createElement('canvas');
    tela.width = 1080;
    tela.height = 1400;
    const ctx = tela.getContext('2d');
    if (!ctx) return dizer('Não foi possível gerar o cartaz neste navegador.', 'erro');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tela.width, tela.height);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, tela.width, 190);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('SeloDigital', tela.width / 2, 118);
    ctx.fillStyle = '#1c1917';
    ctx.font = '800 58px system-ui, sans-serif';
    ctx.fillText(negocio.name.slice(0, 28), tela.width / 2, 290);
    ctx.font = '400 40px system-ui, sans-serif';
    ctx.fillStyle = '#57534e';
    ctx.fillText('Aponta a câmara e junta selos', tela.width / 2, 355);
    ctx.drawImage(imagem, (tela.width - 720) / 2, 410, 720, 720);
    ctx.fillStyle = '#1c1917';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText(codigoSelecionadoQR, tela.width / 2, 1225);
    ctx.font = '400 36px system-ui, sans-serif';
    ctx.fillStyle = '#57534e';
    ctx.fillText(`${negocio.stamps_needed} selos valem: ${negocio.reward}`.slice(0, 44), tela.width / 2, 1305);
    const ligacao = document.createElement('a');
    ligacao.href = tela.toDataURL('image/png');
    ligacao.download = `selo-digital-qr-${codigoSelecionadoQR.toLowerCase()}.png`;
    ligacao.click();
    dizer('Cartaz descarregado. Imprime e põe na montra ou no balcão.', 'ok');
  };

  const resgatar = async (cartao: CardWithCustomer) => {
    if (!negocio || cartao.rewards_ready < 1) return;
    const { error } = await supabase.from('cards').update({
      rewards_ready: cartao.rewards_ready - 1,
      updated_at: new Date().toISOString(),
    }).eq('id', cartao.id);
    if (error) return dizer('Não foi possível resgatar o prémio.', 'erro');
    await supabase.from('stamp_events').insert({ card_id: cartao.id, kind: 'redeem' });
    dizer(`Prémio entregue a ${cartao.customers?.display_name || 'cliente'}: ${negocio.reward}.`, 'ok');
    await carregarPainel(null, negocio);
  };

  const gerarCodigoResgate = async (cartao: CardWithBusiness) => {
    setOcupado(true);
    const { data, error } = await supabase.rpc('gerar_codigo_resgate', { p_card_id: cartao.id });
    setOcupado(false);
    const gerado = Array.isArray(data) ? (data[0] as CodigoResgateGerado | undefined) : undefined;
    if (error || !gerado) {
      return dizer('Não foi possível gerar o código agora. Confirma que tens uma oferta pronta e tenta outra vez.', 'erro');
    }
    setAgora(Date.now());
    setCodigosResgate({ ...codigosResgate, [cartao.id]: gerado });
    dizer('Código gerado. Mostra-o na caixa nos próximos 10 minutos.', 'ok');
  };

  const mensagemEstadoResgate = (estado: string) => {
    if (estado === 'usado') return 'Este código já foi usado. Pede ao cliente para gerar um código novo.';
    if (estado === 'expirado') return 'Este código expirou ou foi substituído por um novo. Pede ao cliente para gerar um código novo.';
    if (estado === 'sem_oferta') return 'Este cliente já não tem oferta pronta para reclamar.';
    return 'Código não encontrado neste negócio. Confirma os 8 dígitos com o cliente.';
  };

  const consultarCodigoResgate = async () => {
    if (!negocio) return;
    const codigo = normalizarCodigoResgate(codigoResgateValidar);
    if (codigo.length !== 8) return dizer('Escreve os 8 dígitos do código do cliente.', 'erro');
    setConfirmacaoResgate(null);
    setOcupado(true);
    const { data, error } = await supabase.rpc('consultar_codigo_resgate', {
      p_business_id: negocio.id, p_codigo: codigo,
    });
    setOcupado(false);
    const resultado = Array.isArray(data) ? (data[0] as ResultadoCodigoResgate | undefined) : undefined;
    if (error || !resultado) {
      setResultadoResgate(null);
      return dizer('Não foi possível validar o código agora. Tenta outra vez daqui a pouco.', 'erro');
    }
    setResultadoResgate(resultado);
    if (resultado.estado !== 'valido') dizer(mensagemEstadoResgate(resultado.estado), 'erro');
  };

  const confirmarCodigoResgate = async () => {
    if (!negocio) return;
    const codigo = normalizarCodigoResgate(codigoResgateValidar);
    if (codigo.length !== 8) return dizer('Escreve os 8 dígitos do código do cliente.', 'erro');
    setOcupado(true);
    const { data, error } = await supabase.rpc('confirmar_codigo_resgate', {
      p_business_id: negocio.id, p_codigo: codigo,
    });
    setOcupado(false);
    const resultado = Array.isArray(data) ? (data[0] as ResultadoCodigoResgate | undefined) : undefined;
    if (error || !resultado) {
      return dizer('Não foi possível confirmar a entrega agora. Tenta outra vez daqui a pouco.', 'erro');
    }
    if (resultado.estado !== 'confirmado') {
      setResultadoResgate(resultado);
      return dizer(mensagemEstadoResgate(resultado.estado), 'erro');
    }
    setResultadoResgate(null);
    setCodigoResgateValidar('');
    setConfirmacaoResgate(`✓ Oferta entregue a ${resultado.cliente || 'cliente'}: ${resultado.oferta || negocio.reward}. Código encerrado.`);
    try { navigator.vibrate?.(60); } catch { /* sem vibracao neste aparelho */ }
    dizer(`Oferta entregue a ${resultado.cliente || 'cliente'}: ${resultado.oferta || negocio.reward}.`, 'ok');
    await carregarPainel(null, negocio);
  };

  const apagarCartao = async (cartao: CardWithBusiness) => {
    if (!cliente) return;
    setOcupado(true);
    await supabase.from('stamp_events').delete().eq('card_id', cartao.id);
    const { data, error } = await supabase.from('cards')
      .delete().eq('id', cartao.id).select('id');
    setOcupado(false);
    setCartaoParaApagar(null);
    setCartaoParaApagarLista(null);
    if (error || !data || data.length === 0) {
      return dizer('Não foi possível apagar este cartão. Tenta outra vez daqui a pouco.', 'erro');
    }
    dizer(`Cartão do ${cartao.businesses?.name || 'negócio'} apagado. A tua conta continua ativa e podes aderir outra vez a zero quando quiseres.`, 'ok');
    await carregarPainel(cliente, null);
  };

  const apagarClienteNegocio = async (cartao: CardWithCustomer) => {
    if (!negocio) return;
    const nomeCliente = cartao.customers?.display_name || 'Cliente';
    setOcupado(true);
    const { error: erroEventos } = await supabase.from('stamp_events')
      .delete().eq('card_id', cartao.id);
    if (erroEventos) {
      setOcupado(false);
      return dizer('Não foi possível apagar este cliente. Tenta outra vez daqui a pouco.', 'erro');
    }
    const { data, error } = await supabase.from('cards')
      .delete().eq('id', cartao.id).eq('business_id', negocio.id).select('id');
    setOcupado(false);
    if (error || !data || data.length === 0) {
      return dizer('Não foi possível apagar este cliente. Tenta outra vez daqui a pouco.', 'erro');
    }
    setConfirmarApagarCliente(false);
    setClienteDetalheId(null);
    dizer(`${nomeCliente} apagado deste negócio. A conta do cliente continua ativa e ele pode aderir outra vez do zero.`, 'ok');
    await carregarPainel(null, negocio);
  };

  const adicionarCodigoPromo = async () => {
    if (!negocio) return;
    const codigo = normalizarCodigoNegocio(novoCodigoPromo);
    const erroCodigo = validarCodigoPromocional(codigo);
    if (erroCodigo) return dizer(erroCodigo, 'erro');
    if (codigo === negocio.promo_code) {
      return dizer('Esse já é o teu código principal, que fica sempre ativo. Escolhe um código promocional diferente.', 'erro');
    }
    if (codigosPromo.some((c) => c.code === codigo)) {
      return dizer('Esse código promocional já existe no teu negócio.', 'erro');
    }
    setOcupado(true);
    const { data: emUso } = await supabase.rpc('codigo_em_uso', { codigo });
    if (emUso) {
      setOcupado(false);
      return dizer('Esse código já está a ser usado. Escolhe outro código promocional.', 'erro');
    }
    const { data, error } = await supabase.from('promo_codes').insert({
      business_id: negocio.id, code: codigo, active: true,
    }).select().single();
    setOcupado(false);
    if (error) {
      return dizer(error.code === '23505'
        ? 'Esse código já está a ser usado. Escolhe outro código promocional.'
        : 'Não foi possível adicionar o código promocional. Tenta outra vez.', 'erro');
    }
    setCodigosPromo([...codigosPromo, data as PromoCode]);
    setNovoCodigoPromo('');
    dizer(`Código promocional ${codigo} ativo. Os clientes podem aderir com ele.`, 'ok');
  };

  const alternarCodigoPromo = async (promo: PromoCode) => {
    setOcupado(true);
    const { data, error } = await supabase.from('promo_codes')
      .update({ active: !promo.active }).eq('id', promo.id).select().single();
    setOcupado(false);
    if (error || !data) return dizer('Não foi possível mudar o estado deste código. Tenta outra vez.', 'erro');
    const atualizado = data as PromoCode;
    setCodigosPromo(codigosPromo.map((c) => (c.id === promo.id ? atualizado : c)));
    if (!atualizado.active && codigoQR === promo.code) setCodigoQR('');
    dizer(atualizado.active
      ? `Código ${promo.code} ativo outra vez. Novas adesões com ele voltam a funcionar.`
      : `Código ${promo.code} desativado. Novas adesões com ele deixam de funcionar, mas clientes, selos e prémios ficam intactos.`, 'ok');
  };

  const removerCodigoPromo = async (promo: PromoCode) => {
    setOcupado(true);
    const { data, error } = await supabase.from('promo_codes')
      .delete().eq('id', promo.id).select('id');
    setOcupado(false);
    setCodigoParaRemover(null);
    if (error || !data || data.length === 0) {
      return dizer('Não foi possível remover este código. Tenta outra vez.', 'erro');
    }
    setCodigosPromo(codigosPromo.filter((c) => c.id !== promo.id));
    if (codigoQR === promo.code) setCodigoQR('');
    dizer(`Código ${promo.code} removido. Clientes, cartões, selos e prémios ficam intactos, só novas adesões com este código deixam de funcionar.`, 'ok');
  };

  const irParaPainel = () => setVista(utilizador ? 'painel' : 'conta');
  const rotuloPainel = negocio ? 'Negócio' : 'O meu cartão';
  const idsComCartao = new Set(meusCartoes.map((c) => c.business_id));
  const cartaoPorNegocio = new Map(meusCartoes.map((c) => [c.business_id, c]));
  const analise = resumirAnalise(clientesNegocio, eventosNegocio);
  const maiorDiaAnalise = Math.max(1, ...analise.ultimos14Dias.map((dia) => dia.selos));
  const clientesOrdenados = [...clientesNegocio].sort((a, b) => {
    const ultimaA = analise.porCartao[a.id]?.ultimaVisita || '';
    const ultimaB = analise.porCartao[b.id]?.ultimaVisita || '';
    if (ultimaA !== ultimaB) return ultimaB.localeCompare(ultimaA);
    return b.updated_at.localeCompare(a.updated_at);
  });
  const cartaoDetalhe = clienteDetalheId
    ? clientesNegocio.find((cartao) => cartao.id === clienteDetalheId) || null
    : null;
  const detalheCliente = cartaoDetalhe ? resumirDetalheCliente(cartaoDetalhe.id, eventosNegocio) : null;
  const maiorDiaDetalhe = detalheCliente
    ? Math.max(1, ...detalheCliente.ultimos14Dias.map((dia) => dia.selos))
    : 1;
  const negociosVisiveis = ordenarNegocios(
    negocios.filter((neg) => negocioCorrespondeProcura(neg, procuraNegocios)),
    idsComCartao,
  );

  return (
    <div className="pagina">
      <header className="topo">
        <button className="marca" onClick={() => setVista('inicio')} aria-label="Selo Digital, ir para o início">
          <span>Selo<span className="marca-laranja">Digital</span></span>
        </button>
        <div className="topo-direita">
          <button
            className="botao-tema"
            type="button"
            onClick={alternarTema}
            aria-pressed={tema === 'claro'}
            aria-label={tema === 'escuro' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            title={tema === 'escuro' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
          >
            {tema === 'escuro' ? (
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
              </svg>
            ) : (
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>
          {instalar && (
            <button className="botao-painel secundario" onClick={() => {
              const evento = instalar as unknown as { prompt: () => void };
              evento.prompt();
              setInstalar(null);
            }}>Instalar a app</button>
          )}
          {utilizador
            ? <button className="botao-painel secundario" onClick={sair}>Terminar sessão</button>
            : <button className="botao-painel" onClick={() => { setModoConta('entrar'); setVista('conta'); }}>Abrir painel</button>}
        </div>
      </header>

      {mensagem && <div className={`aviso ${mensagem.tipo}`} role="status">{mensagem.texto}</div>}
      {aCarregar && <div className="aviso info">A carregar a tua conta…</div>}

      {vista === 'inicio' && (
        <Landing
          utilizador={Boolean(utilizador)}
          rotuloPainel={rotuloPainel}
          onComecar={(papelEscolhido) => {
            if (utilizador) { setVista('painel'); return; }
            setPapel(papelEscolhido);
            setModoConta('criar');
            setVista('conta');
          }}
          onEntrar={() => { setModoConta('entrar'); setVista('conta'); }}
        />
      )}

      {vista === 'conta' && (!utilizador || modoConta === 'nova-passe') && (
        <section className="seccao">
          <form
            className="conta-cartao"
            onSubmit={(e) => {
              e.preventDefault();
              if (ocupado) return;
              if (modoConta === 'criar') void criarConta();
              else if (modoConta === 'entrar') void entrar();
              else if (modoConta === 'recuperar') void pedirRecuperacao();
              else void guardarNovaPalavraPasse();
            }}
          >
            <h2>
              {modoConta === 'criar' ? 'Criar conta no Selo Digital'
                : modoConta === 'recuperar' ? 'Recuperar a palavra-passe'
                : modoConta === 'nova-passe' ? 'Escolhe a nova palavra-passe'
                : 'Entrar no Selo Digital'}
            </h2>
            <p className="conta-sub">
              {modoConta === 'criar'
                ? 'Cria a conta em segundos e entras logo no teu cartão ou no painel do negócio.'
                : modoConta === 'recuperar'
                  ? 'Escreve o email da tua conta e enviamos um link para criares uma nova palavra-passe.'
                  : modoConta === 'nova-passe'
                    ? 'Escreve a nova palavra-passe da tua conta. Depois ficas logo dentro.'
                    : 'Acede ao teu cartão de selos ou ao painel do teu negócio.'}
            </p>

            {modoConta === 'criar' && (
              <>
                <div className="seletor" aria-label="Tipo de conta">
                  <button type="button" className={papel === 'cliente' ? 'ativo' : ''} onClick={() => setPapel('cliente')}>Sou cliente</button>
                  <button type="button" className={papel === 'negocio' ? 'ativo' : ''} onClick={() => setPapel('negocio')}>Sou o negócio</button>
                </div>
                <label className="campo"><span>{papel === 'cliente' ? 'O teu nome' : 'Nome do negócio'}</span>
                  <input value={nome} onChange={(e) => setNome(e.target.value)}
                    placeholder={papel === 'cliente' ? 'Exemplo: Ana Costa' : 'Exemplo: Café da Praça'} autoComplete="name" />
                </label>
                {papel === 'negocio' && (
                  <>
                    <label className="campo"><span>Categoria</span>
                      <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                        {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </label>
                    <label className="campo"><span>Selos para o prémio</span>
                      <input type="number" min={2} max={30} value={selosNecessarios}
                        onChange={(e) => setSelosNecessarios(Number(e.target.value))} />
                    </label>
                    <label className="campo"><span>Prémio</span>
                      <input value={premio} onChange={(e) => setPremio(e.target.value)} placeholder="Exemplo: Um café grátis" />
                    </label>
                    <label className="campo"><span>Código do negócio</span>
                      <input value={codigoNegocio}
                        onChange={(e) => setCodigoNegocio(normalizarCodigoNegocio(e.target.value))}
                        placeholder="Exemplo: CAFEPRACA-PROMO" autoCapitalize="characters" maxLength={24} />
                      <small style={{ color: 'var(--suave)', lineHeight: 1.45 }}>
                        Código único que os clientes escrevem para aderir. Usa 6 a 24 letras, números ou hífenes.
                      </small>
                    </label>
                  </>
                )}
              </>
            )}

            {modoConta !== 'nova-passe' && (
              <label className="campo"><span>Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="Exemplo: ana@email.pt" autoComplete="email" inputMode="email" />
              </label>
            )}

            {(modoConta === 'criar' || modoConta === 'entrar') && (
              <label className="campo"><span>Palavra-passe</span>
                <span className="campo-senha">
                  <input type={mostrarSenha ? 'text' : 'password'} value={palavraPasse}
                    onChange={(e) => setPalavraPasse(e.target.value)}
                    placeholder="Pelo menos 6 caracteres"
                    autoComplete={modoConta === 'criar' ? 'new-password' : 'current-password'} />
                  <button type="button" className="botao-olho" onClick={() => setMostrarSenha(!mostrarSenha)}
                    aria-pressed={mostrarSenha}
                    aria-label={mostrarSenha ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}>
                    {mostrarSenha ? 'Esconder' : 'Mostrar'}
                  </button>
                </span>
              </label>
            )}

            {modoConta === 'nova-passe' && (
              <label className="campo"><span>Nova palavra-passe</span>
                <span className="campo-senha">
                  <input type={mostrarSenha ? 'text' : 'password'} value={novaPalavraPasse}
                    onChange={(e) => setNovaPalavraPasse(e.target.value)}
                    placeholder="Pelo menos 6 caracteres" autoComplete="new-password" />
                  <button type="button" className="botao-olho" onClick={() => setMostrarSenha(!mostrarSenha)}
                    aria-pressed={mostrarSenha}
                    aria-label={mostrarSenha ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}>
                    {mostrarSenha ? 'Esconder' : 'Mostrar'}
                  </button>
                </span>
              </label>
            )}

            <button type="submit" className={modoConta === 'criar' || modoConta === 'nova-passe' ? 'botao laranja' : 'botao'} disabled={ocupado}>
              {ocupado ? 'Um momento…'
                : modoConta === 'criar' ? 'Criar conta e entrar'
                : modoConta === 'recuperar' ? 'Enviar email de recuperação'
                : modoConta === 'nova-passe' ? 'Guardar nova palavra-passe'
                : 'Entrar'}
            </button>

            {modoConta === 'entrar' && (
              <p className="conta-esqueci">
                <button type="button" onClick={() => setModoConta('recuperar')}>Esqueci a palavra-passe</button>
              </p>
            )}

            <p className="conta-alternar">
              {modoConta === 'entrar' && (
                <>Ainda não tens conta? <button type="button" onClick={() => setModoConta('criar')}>Criar conta</button></>
              )}
              {modoConta === 'criar' && (
                <>Já tens conta? <button type="button" onClick={() => setModoConta('entrar')}>Entrar</button></>
              )}
              {modoConta === 'recuperar' && (
                <>Já te lembraste? <button type="button" onClick={() => setModoConta('entrar')}>Entrar</button></>
              )}
              {modoConta === 'nova-passe' && (
                <button type="button" onClick={() => void sair()}>Cancelar e terminar sessão</button>
              )}
            </p>
          </form>
        </section>
      )}

      {vista === 'painel' && utilizador && cliente && (
        <section className="seccao">
          <p className="saudacao" style={{ color: 'var(--suave)', fontWeight: 600 }}>Olá,</p>
          <h2>{cliente.display_name}</h2>
          {negocioFocado && (() => {
            const cartaoFocado = meusCartoes.find((c) => c.business_id === negocioFocado.id);
            return (
              <div className="painel cartao-focado">
                <p className="cartao-focado-etiqueta">
                  <IconeNfc className="icone-inline" /> {cartaoFocado ? 'O teu cartão neste negócio' : 'Adere ao cartão deste negócio'}
                </p>
                <h3>{negocioFocado.name}</h3>
                {cartaoFocado ? (
                  <>
                    <CartaoSelos negocio={negocioFocado} selos={cartaoFocado.stamps} premios={cartaoFocado.rewards_ready} />
                    <ResgateCliente cartao={cartaoFocado} gerado={codigosResgate[cartaoFocado.id]}
                      agora={agora} ocupado={ocupado}
                      onGerar={(c) => void gerarCodigoResgate(c)} />
                    <p className="cartao-focado-qr-titulo">Mostra este QR na caixa</p>
                    {qrGrande
                      ? <img className="cartao-focado-qr" src={qrGrande} alt={`Código QR de ${cliente.display_name}`} width={320} height={320} />
                      : <p>A gerar o QR…</p>}
                    <p className="codigo">{cliente.code}</p>
                    <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                      O negócio lê este QR e o selo entra na hora.
                    </p>
                  </>
                ) : (
                  <>
                    <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                      {negocioFocado.stamps_needed} selos valem: {negocioFocado.reward.toLowerCase()}.
                      Adere agora e o teu QR fica pronto para mostrar na caixa.
                    </p>
                    <button className="botao laranja" type="button" disabled={ocupado}
                      onClick={() => void aderir(negocioFocado)}>
                      Aderir ao cartão do {negocioFocado.name}
                    </button>
                  </>
                )}
                <button className="botao secundario pequeno" type="button"
                  onClick={() => setNegocioFocado(null)}>
                  Ver todos os meus cartões
                </button>
              </div>
            );
          })()}
          <div className="grelha">
            <div>
              {meusCartoes.length === 0 && (
                <div className="painel">
                  <h3>Ainda não tens cartões</h3>
                  <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                    Adere ao cartão de um negócio na lista ao lado e o teu primeiro selo fica à espera.
                  </p>
                </div>
              )}
              {meusCartoes.map((cartao) => cartao.businesses && (
                <div className="painel" key={cartao.id}>
                  <CartaoSelos negocio={cartao.businesses} selos={cartao.stamps} premios={cartao.rewards_ready} />
                  <ResgateCliente cartao={cartao} gerado={codigosResgate[cartao.id]}
                    agora={agora} ocupado={ocupado}
                    onGerar={(c) => void gerarCodigoResgate(c)} />
                  {cartaoParaApagar === cartao.id ? (
                    <ConfirmacaoApagarCartao
                      cartao={cartao}
                      ocupado={ocupado}
                      onConfirmar={() => void apagarCartao(cartao)}
                      onCancelar={() => setCartaoParaApagar(null)}
                    />
                  ) : (
                    <button className="botao-apagar" type="button" onClick={() => setCartaoParaApagar(cartao.id)}>
                      Apagar cartão
                    </button>
                  )}
                </div>
              ))}
              <div className="painel">
                <h3>Aderir com código do negócio</h3>
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  Se o negócio te deu um código, escreve-o aqui e o cartão fica ativo.
                </p>
                <label className="campo"><span>Código do negócio</span>
                  <input value={codigoAdesao}
                    onChange={(e) => setCodigoAdesao(normalizarCodigoNegocio(e.target.value))}
                    placeholder="Exemplo: CAFEPRACA-PROMO" autoCapitalize="characters" maxLength={24} />
                </label>
                <button className="botao" disabled={ocupado} onClick={aderirPorCodigo}>Aderir com código</button>
              </div>
              <div className="painel">
                <h3>Negócios com cartão de selos</h3>
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  Os negócios onde já tens cartão aparecem primeiro. Podes apagar um cartão
                  aqui mesmo, sem sair desta lista.
                </p>
                <label className="campo procura-negocios"><span>Procurar negócio</span>
                  <input value={procuraNegocios} onChange={(e) => setProcuraNegocios(e.target.value)}
                    placeholder="Nome ou categoria, por exemplo café" type="search" />
                </label>
                {negocios.length === 0 && (
                  <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                    Ainda não há negócios registados. Volta daqui a pouco.
                  </p>
                )}
                {negocios.length > 0 && negociosVisiveis.length === 0 && (
                  <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                    Nenhum negócio corresponde a essa procura. Tenta outro nome ou categoria.
                  </p>
                )}
                <div className="lista-clientes">
                  {negociosVisiveis.map((neg) => {
                    const cartao = cartaoPorNegocio.get(neg.id);
                    return (
                      <div className="cliente-linha" key={neg.id}>
                        <div className="info">
                          <strong>{neg.name}</strong>
                          <div>{neg.category} · {neg.stamps_needed} selos valem: {neg.reward.toLowerCase()}</div>
                          {cartao && (
                            <div>
                              {cartao.rewards_ready > 0
                                ? `Cartão completo, ${neg.stamps_needed} de ${neg.stamps_needed} selos. Prémio pronto para reclamar.`
                                : `${cartao.stamps} de ${neg.stamps_needed} selos no teu cartão.`}
                            </div>
                          )}
                          {cartao && cartaoParaApagarLista === cartao.id && (
                            <ConfirmacaoApagarCartao
                              cartao={cartao}
                              ocupado={ocupado}
                              onConfirmar={() => void apagarCartao(cartao)}
                              onCancelar={() => setCartaoParaApagarLista(null)}
                            />
                          )}
                        </div>
                        {cartao ? (
                          <div className="linha-acoes">
                            <span className="insignia">Já tens cartão</span>
                            {cartaoParaApagarLista !== cartao.id && (
                              <button className="botao-apagar" type="button" disabled={ocupado}
                                onClick={() => setCartaoParaApagarLista(cartao.id)}>
                                Apagar cartão
                              </button>
                            )}
                          </div>
                        ) : (
                          <button className="botao pequeno" disabled={ocupado} onClick={() => aderir(neg)}>Aderir</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="painel" style={{ textAlign: 'center', alignSelf: 'start' }}>
              <h3>Mostra este QR na caixa</h3>
              {qr ? <img src={qr} alt={`Código QR de ${cliente.display_name}`} width={220} height={220} /> : <p>A gerar o QR…</p>}
              <p className="codigo">{cliente.code}</p>
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                O negócio lê este QR com a câmara, ou escreve o código, e o selo entra na hora.
              </p>
            </div>
          </div>
        </section>
      )}

      {vista === 'painel' && utilizador && negocio && (
        <section className="seccao">
          <h2>{negocio.name}</h2>
          {cartaoDetalhe && detalheCliente ? (
            <div className="painel ficha-cliente">
              <button className="botao secundario pequeno ficha-voltar" type="button"
                onClick={() => { setClienteDetalheId(null); setConfirmarApagarCliente(false); }}>
                ← Voltar aos clientes
              </button>
              <h3>{cartaoDetalhe.customers?.display_name || 'Cliente'}</h3>
              <p className="ficha-subtitulo">
                Código <strong className="codigo">{cartaoDetalhe.customers?.code || 'não registado'}</strong>
                {' · '}Cliente desde {formatarDataLisboa(cartaoDetalhe.customers?.created_at)}
              </p>
              {analiseIndisponivel ? (
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  O detalhe ainda está a ser ativado. Os cartões e os selos continuam a funcionar normalmente.
                </p>
              ) : (
                <>
                  <div className="analise-totais ficha-totais">
                    <div className="analise-total"><strong>{detalheCliente.visitas}</strong><span>Visitas</span></div>
                    <div className="analise-total"><strong>{cartaoDetalhe.stamps}</strong><span>Selos atuais</span></div>
                    <div className="analise-total"><strong>{cartaoDetalhe.rewards_ready}</strong><span>Prontas a reclamar</span></div>
                    <div className="analise-total"><strong>{detalheCliente.ofertasResgatadas}</strong><span>Ofertas resgatadas</span></div>
                  </div>
                  <p className="ficha-resumo">
                    {textoUltimaVisita(detalheCliente.ultimaVisita).replace(/^última/, 'Última')}
                    {' · '}{textoMediaVisitas(detalheCliente.mediaDiasEntreVisitas)}.
                  </p>
                  <p className="analise-grafico-titulo">Selos deste cliente nos últimos 14 dias</p>
                  <div className="analise-grafico" role="img"
                    aria-label={`Selos deste cliente nos últimos 14 dias: ${detalheCliente.ultimos14Dias.map((dia) => `dia ${dia.rotulo}, ${dia.selos}`).join('; ')}`}>
                    {detalheCliente.ultimos14Dias.map((dia) => (
                      <div className="analise-dia" key={dia.chave} title={`Dia ${dia.rotulo}: ${dia.selos} ${dia.selos === 1 ? 'selo' : 'selos'}`}>
                        <span className="analise-valor">{dia.selos > 0 ? dia.selos : ''}</span>
                        <span className="analise-barra-caixa">
                          <span className="analise-barra" style={{ height: `${Math.max(4, (dia.selos / maiorDiaDetalhe) * 100)}%` }} />
                        </span>
                        <span className="analise-rotulo">{dia.rotulo}</span>
                      </div>
                    ))}
                  </div>
                  <p className="analise-grafico-titulo">Histórico recente</p>
                  {detalheCliente.historico.length === 0 ? (
                    <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                      Ainda sem visitas registadas neste cartão.
                    </p>
                  ) : (
                    <>
                      <div className="ficha-historico">
                        {detalheCliente.historico.map((evento, indice) => (
                          <div className="ficha-historico-linha" key={`${evento.created_at}-${evento.kind}-${indice}`}>
                            <strong>{evento.kind === 'redeem' ? 'Oferta resgatada' : 'Selo registado'}</strong>
                            <span>{formatarDataHoraLisboa(evento.created_at)}</span>
                          </div>
                        ))}
                      </div>
                      {detalheCliente.totalHistorico > detalheCliente.historico.length && (
                        <p className="ficha-mais">
                          A mostrar as últimas {detalheCliente.historico.length} de {detalheCliente.totalHistorico} entradas.
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
              <div className="ficha-apagar">
                {confirmarApagarCliente ? (
                  <div className="confirmacao" role="alertdialog"
                    aria-label={`Confirmar apagar ${cartaoDetalhe.customers?.display_name || 'cliente'}`}>
                    <p>
                      Apagar <strong>{cartaoDetalhe.customers?.display_name || 'este cliente'}</strong> deste
                      negócio? O cartão, os {cartaoDetalhe.stamps} {cartaoDetalhe.stamps === 1 ? 'selo' : 'selos'}
                      {cartaoDetalhe.rewards_ready > 0
                        ? `, ${cartaoDetalhe.rewards_ready} ${cartaoDetalhe.rewards_ready === 1 ? 'prémio pronto' : 'prémios prontos'}`
                        : ''} e o histórico perdem-se. A conta do cliente não é apagada e ele
                      pode aderir outra vez do zero quando quiser.
                    </p>
                    <div className="acoes">
                      <button className="botao perigo pequeno" type="button" disabled={ocupado}
                        onClick={() => void apagarClienteNegocio(cartaoDetalhe)}>
                        Sim, apagar cliente
                      </button>
                      <button className="botao secundario pequeno" type="button" disabled={ocupado}
                        onClick={() => setConfirmarApagarCliente(false)}>
                        Manter cliente
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="botao-apagar" type="button" disabled={ocupado}
                    onClick={() => setConfirmarApagarCliente(true)}>
                    Apagar cliente
                  </button>
                )}
              </div>
            </div>
          ) : (
          <>
          <div className="painel analise">
            <h3>Como está o teu cartão</h3>
            {analiseIndisponivel ? (
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                A análise ainda está a ser ativada. Os cartões e os selos continuam a funcionar normalmente.
              </p>
            ) : (
              <>
                <div className="analise-totais">
                  <div className="analise-total"><strong>{analise.clientes}</strong><span>Clientes</span></div>
                  <div className="analise-total"><strong>{analise.selosDados}</strong><span>Selos dados</span></div>
                  <div className="analise-total"><strong>{analise.ofertasResgatadas}</strong><span>Ofertas resgatadas</span></div>
                  <div className="analise-total"><strong>{analise.ofertasProntas}</strong><span>Prontas a reclamar</span></div>
                </div>
                <p className="analise-grafico-titulo">Selos dados nos últimos 14 dias</p>
                <div className="analise-grafico" role="img"
                  aria-label={`Selos dados nos últimos 14 dias: ${analise.ultimos14Dias.map((dia) => `dia ${dia.rotulo}, ${dia.selos}`).join('; ')}`}>
                  {analise.ultimos14Dias.map((dia) => (
                    <div className="analise-dia" key={dia.chave} title={`Dia ${dia.rotulo}: ${dia.selos} ${dia.selos === 1 ? 'selo' : 'selos'}`}>
                      <span className="analise-valor">{dia.selos > 0 ? dia.selos : ''}</span>
                      <span className="analise-barra-caixa">
                        <span className="analise-barra" style={{ height: `${Math.max(4, (dia.selos / maiorDiaAnalise) * 100)}%` }} />
                      </span>
                      <span className="analise-rotulo">{dia.rotulo}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="grelha">
            <div className="painel">
              <h3>O teu cartão de selos</h3>
              <label className="campo"><span>Nome do negócio</span>
                <input value={edicao.name} onChange={(e) => setEdicao({ ...edicao, name: e.target.value })} />
              </label>
              <label className="campo"><span>Categoria</span>
                <select value={edicao.category} onChange={(e) => setEdicao({ ...edicao, category: e.target.value })}>
                  {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="campo"><span>Selos para o prémio</span>
                <input type="number" min={2} max={30} value={edicao.stamps_needed}
                  onChange={(e) => setEdicao({ ...edicao, stamps_needed: Number(e.target.value) })} />
              </label>
              <label className="campo"><span>Prémio</span>
                <input value={edicao.reward} onChange={(e) => setEdicao({ ...edicao, reward: e.target.value })} />
              </label>
              <label className="campo"><span>Código do negócio</span>
                <input value={edicao.promo_code}
                  onChange={(e) => setEdicao({ ...edicao, promo_code: normalizarCodigoNegocio(e.target.value) })}
                  placeholder="Exemplo: CAFEPRACA-PROMO" autoCapitalize="characters" maxLength={24} />
                <small style={{ color: 'var(--suave)', lineHeight: 1.45 }}>
                  Código único que os clientes escrevem para aderir. Usa 6 a 24 letras, números ou hífenes.
                </small>
              </label>
              {negocio.promo_code ? (
                <p style={{ lineHeight: 1.55 }}>
                  Código para partilhar com os clientes: <strong className="codigo">{negocio.promo_code}</strong>
                </p>
              ) : (
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  Ainda não tens código do negócio. Escreve um acima e guarda o cartão para o partilhares.
                </p>
              )}
              <button className="botao" disabled={ocupado} onClick={guardarNegocio}>Guardar cartão</button>
            </div>
            <div className="painel">
              <h3>Registar visita</h3>
              <div aria-live="polite">
                {confirmacaoVisita && (
                  <div className="confirmacao-visita" role="status">
                    <strong>{confirmacaoVisita.titulo}</strong>
                    <span>{confirmacaoVisita.detalhe}</span>
                  </div>
                )}
              </div>
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Lê o QR que o cliente mostra, ou escreve o código dele à mão. O cliente
                precisa de ter aderido ao teu cartão na app.
              </p>
              {!leitorAberto && (
                <button className="botao laranja" type="button" disabled={ocupado}
                  onClick={() => { setConfirmacaoVisita(null); setLeitorAberto(true); }}>
                  Ler QR do cliente
                </button>
              )}
              {leitorAberto && (
                <LeitorQR onCodigo={aoLerQRCliente} onCancelar={() => setLeitorAberto(false)} />
              )}
              <label className="campo" style={{ marginTop: 18 }}><span>Código do cliente, escrito à mão</span>
                <input value={codigoVisita} onChange={(e) => { setConfirmacaoVisita(null); setCodigoVisita(e.target.value); }}
                  placeholder="Exemplo: SELOS-MARIA-4821" autoCapitalize="characters" />
              </label>
              <button className="botao" disabled={ocupado} onClick={() => void registarVisita()}>Somar um selo</button>
            </div>
          </div>

          <div className="painel">
            <h3>Validar código de resgate</h3>
            <div aria-live="polite">
              {confirmacaoResgate && (
                <div className="confirmacao-visita" role="status">
                  <strong>{confirmacaoResgate}</strong>
                </div>
              )}
            </div>
            <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
              Quando um cliente reclamar a oferta, pede-lhe o código de 8 dígitos que ele
              gera na app. Escreve-o aqui, confirma cliente e oferta, e só depois entregas.
              Cada código só funciona uma vez e dura 10 minutos.
            </p>
            <label className="campo"><span>Código de resgate do cliente</span>
              <input value={formatarCodigoResgate(codigoResgateValidar)}
                onChange={(e) => { setResultadoResgate(null); setConfirmacaoResgate(null); setCodigoResgateValidar(normalizarCodigoResgate(e.target.value)); }}
                placeholder="Exemplo: 1234 5678" inputMode="numeric" autoComplete="one-time-code" />
            </label>
            <button className="botao" type="button" disabled={ocupado} onClick={() => void consultarCodigoResgate()}>
              Verificar código
            </button>
            {resultadoResgate && resultadoResgate.estado === 'valido' && (
              <div className="resgate-valido" role="status">
                <strong>✓ Código válido</strong>
                <span>{resultadoResgate.cliente || 'Cliente'} pode reclamar: {resultadoResgate.oferta || negocio.reward}.</span>
                <button className="botao laranja" type="button" disabled={ocupado}
                  onClick={() => void confirmarCodigoResgate()}>
                  Confirmar entrega da oferta
                </button>
              </div>
            )}
            {resultadoResgate && resultadoResgate.estado !== 'valido' && (
              <p className="resgate-recusado" role="alert">{mensagemEstadoResgate(resultadoResgate.estado)}</p>
            )}
          </div>

          <div className="painel qr-adesao">
            <h3>QR para os clientes aderirem</h3>
            {negocio.promo_code ? (
              <>
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  O cliente aponta a câmara do telemóvel a este QR, a app abre com o teu
                  código já preenchido e ele adere sem escrever nada. Descarrega o cartaz
                  e põe na montra ou no balcão.
                </p>
                <div className="seletor-codigo" aria-label="Escolher código do QR">
                  <button
                    type="button"
                    className={codigoSelecionadoQR === negocio.promo_code ? 'ativo' : ''}
                    onClick={() => setCodigoQR('')}
                  >
                    Principal: {negocio.promo_code}
                  </button>
                  {codigosPromo.filter((c) => c.active).map((promo) => (
                    <button
                      type="button"
                      key={promo.id}
                      className={codigoSelecionadoQR === promo.code ? 'ativo' : ''}
                      onClick={() => setCodigoQR(promo.code)}
                    >
                      {promo.code}
                    </button>
                  ))}
                </div>
                {qrNegocio
                  ? <img className="qr-adesao-imagem" src={qrNegocio} alt={`QR de adesão ao cartão do ${negocio.name}`} width={280} height={280} />
                  : <p>A gerar o QR…</p>}
                <p className="codigo">{codigoSelecionadoQR}</p>
                <p className="qr-adesao-link">{linkAdesao(codigoSelecionadoQR, window.location.origin)}</p>
                <button className="botao laranja" type="button" onClick={() => void descarregarCartaz()}>
                  Descarregar cartaz para imprimir
                </button>
              </>
            ) : (
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Cria primeiro o código do negócio no cartão acima e guarda. O QR de adesão
                aparece aqui logo a seguir.
              </p>
            )}
          </div>

          <div className="painel nfc-painel">
            <h3><IconeNfc className="icone-inline" /> Autocolantes NFC para o balcão</h3>
            {negocio.promo_code ? (
              <>
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  Com um autocolante NFC no balcão, o cliente encosta o telemóvel e a app
                  abre logo no sítio certo, sem câmara e sem escrever códigos. Grava um
                  autocolante com cada link. Usa sempre o código principal, para os
                  autocolantes continuarem a funcionar.
                </p>
                <div className="nfc-links">
                  <div className="nfc-link-caixa">
                    <strong>Autocolante de adesão</strong>
                    <span>Para a montra e o balcão. Quem encosta adere ao teu cartão.</span>
                    <span className="nfc-texto-autocolante">«Encosta o telemóvel e junta-te ao clube»</span>
                    <span className="qr-adesao-link">{linkAdesao(negocio.promo_code, window.location.origin)}</span>
                    <button className="botao secundario pequeno" type="button"
                      onClick={() => void copiarLink(linkAdesao(negocio.promo_code || '', window.location.origin), 'adesao')}>
                      <IconeCopiar className="icone-inline" /> {linkCopiado === 'adesao' ? 'Link copiado' : 'Copiar link de adesão'}
                    </button>
                  </div>
                  <div className="nfc-link-caixa">
                    <strong>Autocolante do cartão</strong>
                    <span>Para junto da caixa. Quem encosta vê o cartão dele com o QR grande, pronto para leres.</span>
                    <span className="nfc-texto-autocolante">«Encosta o telemóvel e mostra o teu cartão»</span>
                    <span className="qr-adesao-link">{linkCartao(negocio.promo_code, window.location.origin)}</span>
                    <button className="botao secundario pequeno" type="button"
                      onClick={() => void copiarLink(linkCartao(negocio.promo_code || '', window.location.origin), 'cartao')}>
                      <IconeCopiar className="icone-inline" /> {linkCopiado === 'cartao' ? 'Link copiado' : 'Copiar link do cartão'}
                    </button>
                  </div>
                </div>
                <ol className="nfc-passos">
                  <li>Instala uma app gratuita de gravação NFC, por exemplo a NFC Tools.</li>
                  <li>Na app, escolhe Escrever, depois Adicionar um registo, depois URL, e cola o link copiado.</li>
                  <li>Escolhe Escrever e encosta o autocolante à parte de trás do telemóvel até confirmar.</li>
                  <li>Testa com outro telemóvel: encosta e confirma que abre a página certa.</li>
                  <li>Só depois de testar, bloqueia o autocolante na app, para ninguém alterar o link. Bloquear não tem volta atrás.</li>
                </ol>
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  O selo continua a ser somado por ti, a ler o QR do cliente. O autocolante
                  só abre a página certa, por isso ninguém soma selos sozinho.
                </p>
              </>
            ) : (
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Cria primeiro o código do negócio no cartão acima e guarda. Os links dos
                autocolantes NFC aparecem aqui logo a seguir.
              </p>
            )}
          </div>

          <div className="painel">
            <h3>Códigos promocionais</h3>
            <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
              Além do código principal, que fica sempre ativo e mantém o cartaz a funcionar,
              podes criar códigos para campanhas, por exemplo um por montra ou por época.
              Desativar ou remover um código só impede novas adesões com ele. Clientes,
              cartões, selos e prémios nunca são apagados.
            </p>
            {negocio.promo_code && (
              <div className="lista-clientes">
                <div className="cliente-linha">
                  <div className="info">
                    <strong className="codigo">{negocio.promo_code}</strong>{' '}
                    <span className="insignia">Principal, sempre ativo</span>
                    <div>Este código não pode ser removido. É o do cartaz da montra.</div>
                  </div>
                </div>
              </div>
            )}
            {codigosIndisponiveis ? (
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Os códigos promocionais ainda estão a ser ativados. Tenta daqui a pouco.
                O código principal continua a funcionar normalmente.
              </p>
            ) : (
              <>
                <label className="campo" style={{ marginTop: 18 }}><span>Novo código promocional</span>
                  <input value={novoCodigoPromo}
                    onChange={(e) => setNovoCodigoPromo(normalizarCodigoNegocio(e.target.value))}
                    placeholder="Exemplo: NATAL2026" autoCapitalize="characters" maxLength={24} />
                  <small style={{ color: 'var(--suave)', lineHeight: 1.45 }}>
                    Único em toda a app. Usa 6 a 24 letras, números ou hífenes.
                  </small>
                </label>
                <button className="botao laranja" disabled={ocupado} onClick={() => void adicionarCodigoPromo()}>
                  Adicionar código promocional
                </button>
                {codigosPromo.length === 0 ? (
                  <p style={{ color: 'var(--suave)', lineHeight: 1.55, marginTop: 18 }}>
                    Ainda não tens códigos promocionais. Cria o primeiro acima.
                  </p>
                ) : (
                  <div className="lista-clientes">
                    {codigosPromo.map((promo) => (
                      <div className="cliente-linha" key={promo.id}>
                        <div className="info">
                          <strong className="codigo">{promo.code}</strong>{' '}
                          <span className={promo.active ? 'insignia' : 'insignia inativa'}>
                            {promo.active ? 'Ativo' : 'Desativado'}
                          </span>
                          <div>
                            {promo.active
                              ? 'Clientes podem aderir com este código.'
                              : 'Novas adesões com este código estão bloqueadas.'}
                          </div>
                          {codigoParaRemover === promo.id && (
                            <div className="confirmacao" role="alertdialog" aria-label={`Confirmar remover código ${promo.code}`}>
                              <p>
                                Remover o código <strong>{promo.code}</strong>? Só novas adesões
                                com ele deixam de funcionar. Clientes, cartões, selos e prémios
                                ficam intactos.
                              </p>
                              <div className="acoes">
                                <button className="botao perigo pequeno" disabled={ocupado} onClick={() => void removerCodigoPromo(promo)}>
                                  Sim, remover código
                                </button>
                                <button className="botao secundario pequeno" disabled={ocupado} onClick={() => setCodigoParaRemover(null)}>
                                  Manter código
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                        {codigoParaRemover !== promo.id && (
                          <div className="acoes" style={{ marginTop: 0 }}>
                            <button className="botao secundario pequeno" disabled={ocupado} onClick={() => void alternarCodigoPromo(promo)}>
                              {promo.active ? 'Desativar' : 'Ativar'}
                            </button>
                            <button className="botao-apagar" type="button" disabled={ocupado} onClick={() => setCodigoParaRemover(promo.id)}>
                              Remover
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="painel">
            <h3>Clientes com cartão</h3>
            {confirmacaoVisita && (
              <div className="confirmacao-visita" aria-hidden="true">
                <strong>{confirmacaoVisita.titulo}</strong>
                <span>{confirmacaoVisita.detalhe}</span>
              </div>
            )}
            {clientesNegocio.length === 0 && (
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Ainda nenhum cliente aderiu. Partilha a app na caixa e os cartões aparecem aqui.
              </p>
            )}
            <div className="lista-clientes">
              {clientesOrdenados.map((cartao) => (
                <div className="cliente-linha" key={cartao.id}>
                  <div className="info">
                    <button className="cliente-nome" type="button"
                      onClick={() => setClienteDetalheId(cartao.id)}
                      aria-label={`Ver detalhe de ${cartao.customers?.display_name || 'cliente'}`}>
                      <strong>{cartao.customers?.display_name || 'Cliente'}</strong>
                      <span aria-hidden="true">Ver detalhe ›</span>
                    </button>{' '}
                    {cartao.rewards_ready > 0 && <span className="insignia">Prémio pronto</span>}
                    <div>{cartao.rewards_ready > 0
                      ? `Cartão completo, ${negocio.stamps_needed} de ${negocio.stamps_needed} selos`
                      : `${cartao.stamps} de ${negocio.stamps_needed} selos`} · {cartao.customers?.code}</div>
                    <div>
                      {(analise.porCartao[cartao.id]?.visitas || 0) === 1
                        ? 'Voltou 1 vez'
                        : `Voltou ${analise.porCartao[cartao.id]?.visitas || 0} vezes`}
                      {' · '}{textoUltimaVisita(analise.porCartao[cartao.id]?.ultimaVisita || null)}
                    </div>
                    {cartao.rewards_ready > 0 && <div>{cartao.rewards_ready} prémio(s) por resgatar</div>}
                  </div>
                  <div className="acoes" style={{ marginTop: 0 }}>
                    <button className="botao secundario pequeno" onClick={() => somarSeloCartao(cartao)}>Somar selo</button>
                    {cartao.rewards_ready > 0 && (
                      <button className="botao pequeno" onClick={() => resgatar(cartao)}>Resgatar prémio</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          </>
          )}
        </section>
      )}

      {vista === 'painel' && utilizador && !cliente && !negocio && !aCarregar && (
        <section className="seccao">
          <div className="painel estreito">
            <h3>Falta completar a conta</h3>
            <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
              A tua conta existe, mas ainda não tem perfil de cliente nem de negócio.
              Termina a sessão e cria a conta outra vez escolhendo o tipo de conta,
              ou fala connosco se já tinhas cartão.
            </p>
            <button className="botao secundario" onClick={sair}>Terminar sessão</button>
          </div>
        </section>
      )}

      <footer className="rodape">
        <div className="marca"><span>Selo<span className="marca-laranja">Digital</span></span></div>
        <p className="rodape-frase">Fidelidade digital para negócios locais que valorizam os seus clientes.</p>
        <div className="rodape-links">
          <button onClick={() => setVista('inicio')}>Início</button>
          {!utilizador && <button onClick={() => { setModoConta('entrar'); setVista('conta'); }}>Entrar</button>}
          {!utilizador && <button onClick={() => { setModoConta('criar'); setVista('conta'); }}>Criar conta</button>}
          {utilizador && <button onClick={() => setVista('painel')}>{rotuloPainel}</button>}
        </div>
        <p className="rodape-nota">
          O cliente adere pelo QR da montra, mostra o seu QR em cada visita e vê o prémio
          a aproximar-se. O negócio soma selos em segundos e recompensa quem volta.
          Cada pessoa vê apenas os seus cartões, cada negócio apenas os seus clientes.
        </p>
        <div className="rodape-gigante" aria-hidden="true">SELO DIGITAL</div>
        <div className="rodape-final">
          <span>Selo Digital, cartão de fidelidade digital sem Wallet.</span>
          <span>Feito em Portugal, para negócios locais.</span>
        </div>
      </footer>

      <nav className="navegacao" aria-label="Navegação principal">
        <button className={vista === 'inicio' ? 'ativo' : ''} onClick={() => setVista('inicio')}>Início</button>
        <button className={vista !== 'inicio' ? 'ativo' : ''} onClick={irParaPainel}>
          {utilizador ? rotuloPainel : 'Entrar ou criar conta'}
        </button>
      </nav>
    </div>
  );
}
