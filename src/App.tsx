import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { User } from '@supabase/supabase-js';
import {
  supabase,
  Business,
  Customer,
  CardWithBusiness,
  CardWithCustomer,
} from './supabase';
import { gerarCodigo, somarSelo, traduzirErro } from './logica';

type Vista = 'inicio' | 'conta' | 'painel';
type Papel = 'cliente' | 'negocio';

const CATEGORIAS = ['Café de bairro', 'Barbearia', 'Restaurante', 'Padaria', 'Loja local', 'Outro negócio local'];

interface Mensagem { texto: string; tipo: 'ok' | 'erro' | 'info' }

function CartaoSelos({ negocio, selos, premios }: { negocio: Business; selos: number; premios: number }) {
  const total = negocio.stamps_needed;
  const mostrados = Math.min(selos, total);
  return (
    <div className="cartao-selos">
      <div className="negocio">{negocio.name}</div>
      <div className="recompensa">{total} selos valem: {negocio.reward.toLowerCase()}</div>
      <div className="selos" aria-label={`${selos} de ${total} selos`}>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={i < mostrados ? 'selo cheio' : 'selo'}>{i < mostrados ? '✓' : i + 1}</div>
        ))}
      </div>
      <div className="progresso">
        {premios > 0
          ? `${premios} ${premios === 1 ? 'prémio pronto' : 'prémios prontos'} para resgatar.`
          : selos === 0
            ? 'Cartão novo. O primeiro selo está à espera.'
            : `Faltam ${total - selos} ${total - selos === 1 ? 'selo' : 'selos'}.`}
      </div>
    </div>
  );
}

const NEGOCIO_DEMO: Business = {
  id: 'demo', owner_id: 'demo', name: 'Café da Praça', category: 'Café de bairro',
  stamps_needed: 8, reward: 'Um café grátis', created_at: '',
};

export default function App() {
  const [vista, setVista] = useState<Vista>('inicio');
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

  // Formulario de conta
  const [modoConta, setModoConta] = useState<'entrar' | 'criar'>('criar');
  const [papel, setPapel] = useState<Papel>('cliente');
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS[0]);
  const [selosNecessarios, setSelosNecessarios] = useState(8);
  const [premio, setPremio] = useState('Um café grátis');
  const [email, setEmail] = useState('');
  const [palavraPasse, setPalavraPasse] = useState('');

  // Edicao do negocio e registo de visita
  const [edicao, setEdicao] = useState({ name: '', category: CATEGORIAS[0], stamps_needed: 8, reward: '' });
  const [codigoVisita, setCodigoVisita] = useState('');

  const dizer = useCallback((texto: string, tipo: Mensagem['tipo']) => setMensagem({ texto, tipo }), []);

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
        .select('*, customers(display_name, code)')
        .eq('business_id', neg.id)
        .order('updated_at', { ascending: false });
      setClientesNegocio((data as CardWithCustomer[]) || []);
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
      const { data, error } = await supabase.from('businesses').insert({
        owner_id: user.id,
        name: String(meta.nome || 'O meu negócio').slice(0, 80),
        category: String(meta.categoria || CATEGORIAS[0]),
        stamps_needed: Math.min(30, Math.max(2, Number(meta.selos) || 8)),
        reward: String(meta.premio || 'Uma recompensa').slice(0, 80),
      }).select().single();
      if (error) throw error;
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
      setACarregar(false);
      return;
    }
    try {
      const { cli, neg } = await garantirPerfil(user);
      setCliente(cli);
      setNegocio(neg);
      if (neg) setEdicao({ name: neg.name, category: neg.category, stamps_needed: neg.stamps_needed, reward: neg.reward });
      await carregarPainel(cli, neg);
    } catch (e) {
      dizer(e instanceof Error ? e.message : 'Não foi possível carregar a tua conta.', 'erro');
    }
    setACarregar(false);
  }, [garantirPerfil, carregarPainel, dizer]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => aplicarSessao(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, sessao) => {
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

  const criarConta = async () => {
    if (nome.trim().length < 2) return dizer(papel === 'cliente' ? 'Escreve o teu nome.' : 'Escreve o nome do negócio.', 'erro');
    if (!email.includes('@')) return dizer('Escreve um email válido.', 'erro');
    if (palavraPasse.length < 6) return dizer('A palavra-passe precisa de pelo menos 6 caracteres.', 'erro');
    setOcupado(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: palavraPasse,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          papel,
          nome: nome.trim(),
          categoria,
          selos: selosNecessarios,
          premio: premio.trim(),
        },
      },
    });
    setOcupado(false);
    if (error) return dizer(traduzirErro(error.message), 'erro');
    if (data.session?.user) {
      dizer('Conta criada. Bem-vindo ao Selo Digital.', 'ok');
      setVista('painel');
    } else {
      setModoConta('entrar');
      dizer('Conta criada. Se a confirmação por email estiver ativa, abre o email que te enviamos para confirmar e depois entra aqui com a tua palavra-passe.', 'info');
    }
  };

  const entrar = async () => {
    if (!email.includes('@')) return dizer('Escreve um email válido.', 'erro');
    if (!palavraPasse) return dizer('Escreve a tua palavra-passe.', 'erro');
    setOcupado(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: palavraPasse });
    setOcupado(false);
    if (error) return dizer(traduzirErro(error.message), 'erro');
    dizer('Sessão iniciada. Bem-vindo de volta.', 'ok');
    setVista('painel');
  };

  const sair = async () => {
    await supabase.auth.signOut();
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
    dizer(`Cartão do ${neg.name} ativo. Mostra o teu QR em cada visita.`, 'ok');
    await carregarPainel(cliente, null);
  };

  const guardarNegocio = async () => {
    if (!negocio) return;
    if (edicao.name.trim().length < 2) return dizer('Escreve o nome do negócio.', 'erro');
    setOcupado(true);
    const { data, error } = await supabase.from('businesses').update({
      name: edicao.name.trim(),
      category: edicao.category,
      stamps_needed: Math.min(30, Math.max(2, edicao.stamps_needed || 8)),
      reward: edicao.reward.trim() || 'Uma recompensa',
    }).eq('id', negocio.id).select().single();
    setOcupado(false);
    if (error) return dizer('Não foi possível guardar. Tenta outra vez.', 'erro');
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
    dizer(
      seguinte.completou
        ? `Cartão completo. ${nomeCliente} ganhou: ${negocio.reward}. O cartão voltou a zero.`
        : `Selo registado para ${nomeCliente}. Faltam ${negocio.stamps_needed - seguinte.stamps}.`,
      'ok',
    );
    await carregarPainel(null, negocio);
  };

  const registarVisita = async () => {
    if (!negocio) return;
    const codigo = codigoVisita.trim().toUpperCase();
    if (codigo.length < 6) return dizer('Escreve o código completo do cliente.', 'erro');
    setOcupado(true);
    const { data: cli } = await supabase.from('customers').select('*').eq('code', codigo).maybeSingle();
    if (!cli) {
      setOcupado(false);
      return dizer('Código não encontrado, ou o cliente ainda não aderiu ao teu cartão na app. Pede-lhe para aderir primeiro e mostrar o QR.', 'erro');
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

  const irParaPainel = () => setVista(utilizador ? 'painel' : 'conta');
  const rotuloPainel = negocio ? 'Negócio' : 'O meu cartão';
  const idsComCartao = new Set(meusCartoes.map((c) => c.business_id));

  return (
    <div className="pagina">
      <header className="topo">
        <div className="marca">
          <img src="/icon-192.png" alt="" />
          <div>Selo Digital<small>Fidelidade digital, sem Wallet</small></div>
        </div>
        <div className="acoes" style={{ marginTop: 0 }}>
          {instalar && (
            <button className="botao secundario pequeno" onClick={() => {
              const evento = instalar as unknown as { prompt: () => void };
              evento.prompt();
              setInstalar(null);
            }}>Instalar a app</button>
          )}
          {utilizador && <button className="botao secundario pequeno" onClick={sair}>Terminar sessão</button>}
        </div>
      </header>

      {mensagem && <div className={`aviso ${mensagem.tipo}`} role="status">{mensagem.texto}</div>}
      {aCarregar && <div className="aviso info">A carregar a tua conta…</div>}

      {vista === 'inicio' && (
        <>
          <section className="heroi">
            <div>
              <span className="etiqueta">Para cafés, barbearias e restaurantes</span>
              <h1>O cartão de selos que vive no <span className="destaque">telemóvel</span> do cliente.</h1>
              <p className="subtitulo">
                Sem papel perdido, sem Apple Wallet, sem app da loja. O cliente cria a conta,
                adere ao cartão do negócio, mostra o QR em cada visita e vê os selos a crescer
                até ao prémio.
              </p>
              <div className="acoes">
                <button className="botao" onClick={() => { setPapel('cliente'); irParaPainel(); }}>
                  {utilizador ? rotuloPainel : 'Criar a minha conta'}
                </button>
                {!utilizador && (
                  <button className="botao secundario" onClick={() => { setPapel('negocio'); setVista('conta'); }}>
                    Sou o negócio
                  </button>
                )}
              </div>
            </div>
            <div className="telemovel" aria-label="Demonstração do cartão no telemóvel">
              <div className="ecra">
                <p className="saudacao">Demonstração, dados fictícios</p>
                <p className="nome-cliente">Maria Sousa</p>
                <CartaoSelos negocio={NEGOCIO_DEMO} selos={5} premios={0} />
                <div className="qr-caixa">
                  <strong>Mostra este QR na caixa</strong>
                  <p className="codigo">SELOS-MARIA-4821</p>
                </div>
              </div>
            </div>
          </section>

          <section className="seccao">
            <h2>Como funciona</h2>
            <div className="passos">
              <article className="passo">
                <div className="numero">1</div>
                <h3>O negócio cria o cartão</h3>
                <p>Nome, número de selos e prémio. Por exemplo, oito cafés valem um café grátis.</p>
              </article>
              <article className="passo">
                <div className="numero">2</div>
                <h3>O cliente cria a conta</h3>
                <p>Email e palavra-passe. Adere ao cartão do negócio e recebe o seu QR pessoal.</p>
              </article>
              <article className="passo">
                <div className="numero">3</div>
                <h3>Cada visita soma um selo</h3>
                <p>Na caixa, o negócio regista o código. Cartão completo, prémio pronto, cartão a zero.</p>
              </article>
            </div>
          </section>
        </>
      )}

      {vista === 'conta' && !utilizador && (
        <section className="seccao">
          <h2>{modoConta === 'criar' ? 'Criar conta' : 'Entrar'}</h2>
          <div className="painel estreito">
            <div className="seletor" role="tablist" aria-label="Entrar ou criar conta">
              <button className={modoConta === 'criar' ? 'ativo' : ''} onClick={() => setModoConta('criar')}>Criar conta</button>
              <button className={modoConta === 'entrar' ? 'ativo' : ''} onClick={() => setModoConta('entrar')}>Entrar</button>
            </div>

            {modoConta === 'criar' && (
              <>
                <div className="seletor" aria-label="Tipo de conta">
                  <button className={papel === 'cliente' ? 'ativo' : ''} onClick={() => setPapel('cliente')}>Sou cliente</button>
                  <button className={papel === 'negocio' ? 'ativo' : ''} onClick={() => setPapel('negocio')}>Sou o negócio</button>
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
                  </>
                )}
              </>
            )}

            <label className="campo"><span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Exemplo: ana@email.pt" autoComplete="email" />
            </label>
            <label className="campo"><span>Palavra-passe</span>
              <input type="password" value={palavraPasse} onChange={(e) => setPalavraPasse(e.target.value)}
                placeholder="Pelo menos 6 caracteres"
                autoComplete={modoConta === 'criar' ? 'new-password' : 'current-password'} />
            </label>

            <button className="botao" disabled={ocupado} onClick={modoConta === 'criar' ? criarConta : entrar}>
              {ocupado ? 'Um momento…' : modoConta === 'criar' ? 'Criar conta' : 'Entrar'}
            </button>
            {modoConta === 'criar' && (
              <div className="aviso info">
                Se a confirmação por email estiver ativa, recebes um email para confirmar a conta
                antes de entrares pela primeira vez. Vê também a pasta de spam.
              </div>
            )}
          </div>
        </section>
      )}

      {vista === 'painel' && utilizador && cliente && (
        <section className="seccao">
          <p className="saudacao" style={{ color: 'var(--suave)', fontWeight: 600 }}>Olá,</p>
          <h2>{cliente.display_name}</h2>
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
                  {cartao.rewards_ready > 0 && (
                    <p style={{ lineHeight: 1.55 }}>
                      Mostra o teu QR na caixa e pede o resgate: <strong>{cartao.businesses.reward}</strong>.
                    </p>
                  )}
                </div>
              ))}
              <div className="painel">
                <h3>Negócios com cartão de selos</h3>
                {negocios.length === 0 && (
                  <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                    Ainda não há negócios registados. Volta daqui a pouco.
                  </p>
                )}
                <div className="lista-clientes">
                  {negocios.map((neg) => (
                    <div className="cliente-linha" key={neg.id}>
                      <div className="info">
                        <strong>{neg.name}</strong>
                        <div>{neg.category} · {neg.stamps_needed} selos valem: {neg.reward.toLowerCase()}</div>
                      </div>
                      {idsComCartao.has(neg.id)
                        ? <span className="insignia">Já tens cartão</span>
                        : <button className="botao pequeno" disabled={ocupado} onClick={() => aderir(neg)}>Aderir</button>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="painel" style={{ textAlign: 'center', alignSelf: 'start' }}>
              <h3>Mostra este QR na caixa</h3>
              {qr ? <img src={qr} alt={`Código QR de ${cliente.display_name}`} width={220} height={220} /> : <p>A gerar o QR…</p>}
              <p className="codigo">{cliente.code}</p>
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                O negócio escreve o código e o selo entra na hora.
              </p>
            </div>
          </div>
        </section>
      )}

      {vista === 'painel' && utilizador && negocio && (
        <section className="seccao">
          <h2>{negocio.name}</h2>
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
              <button className="botao" disabled={ocupado} onClick={guardarNegocio}>Guardar cartão</button>
            </div>
            <div className="painel">
              <h3>Registar visita</h3>
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Escreve o código que o cliente mostra no QR. O cliente precisa de ter aderido
                ao teu cartão na app.
              </p>
              <label className="campo"><span>Código do cliente</span>
                <input value={codigoVisita} onChange={(e) => setCodigoVisita(e.target.value)}
                  placeholder="Exemplo: SELOS-MARIA-4821" autoCapitalize="characters" />
              </label>
              <button className="botao" disabled={ocupado} onClick={registarVisita}>Somar um selo</button>
            </div>
          </div>

          <div className="painel">
            <h3>Clientes com cartão</h3>
            {clientesNegocio.length === 0 && (
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Ainda nenhum cliente aderiu. Partilha a app na caixa e os cartões aparecem aqui.
              </p>
            )}
            <div className="lista-clientes">
              {clientesNegocio.map((cartao) => (
                <div className="cliente-linha" key={cartao.id}>
                  <div className="info">
                    <strong>{cartao.customers?.display_name || 'Cliente'}</strong>{' '}
                    {cartao.rewards_ready > 0 && <span className="insignia">Prémio pronto</span>}
                    <div>{cartao.stamps} de {negocio.stamps_needed} selos · {cartao.customers?.code}</div>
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
        <p>
          <strong>Contas reais:</strong> os dados vivem no Supabase, na Europa, com regras de
          segurança por utilizador. O cliente só vê os seus cartões, o negócio só vê os seus
          clientes. Nesta fase o QR guarda o código legível do cliente, a assinatura rotativa
          contra fraude entra numa fase seguinte.
        </p>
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
