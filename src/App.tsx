import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Cliente, Estado, estadoExemplo, gerarCodigo, resgatar, somarSelo } from './logica';

const CHAVE = 'selo-digital-prototipo-v1';
type Vista = 'inicio' | 'cartao' | 'negocio';

function carregar(): Estado {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) return JSON.parse(bruto) as Estado;
  } catch { /* usa exemplo */ }
  return estadoExemplo;
}

function CartaoSelos({ estado, cliente }: { estado: Estado; cliente: Cliente }) {
  const total = estado.negocio.selosNecessarios;
  return (
    <div className="cartao-selos">
      <div className="negocio">{estado.negocio.nome}</div>
      <div className="recompensa">{total} selos valem: {estado.negocio.recompensa.toLowerCase()}</div>
      <div className="selos" aria-label={`${cliente.selos} de ${total} selos`}>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={i < cliente.selos ? 'selo cheio' : 'selo'}>{i < cliente.selos ? '✓' : i + 1}</div>
        ))}
      </div>
      <div className="progresso">
        {cliente.recompensasProntas > 0
          ? 'Recompensa pronta para resgatar.'
          : cliente.selos === 0
            ? 'Cartão novo. O primeiro selo está à espera.'
            : `Faltam ${total - cliente.selos} ${total - cliente.selos === 1 ? 'selo' : 'selos'}.`}
      </div>
    </div>
  );
}

export default function App() {
  const [estado, setEstado] = useState<Estado>(carregar);
  const [vista, setVista] = useState<Vista>('inicio');
  const [mensagem, setMensagem] = useState<{ texto: string; tipo: 'ok' | 'erro' | 'info' } | null>(null);
  const [nome, setNome] = useState('');
  const [contacto, setContacto] = useState('');
  const [codigoVisita, setCodigoVisita] = useState('');
  const [qr, setQr] = useState('');
  const [instalar, setInstalar] = useState<Event | null>(null);

  useEffect(() => { localStorage.setItem(CHAVE, JSON.stringify(estado)); }, [estado]);

  useEffect(() => {
    const ouvinte = (e: Event) => { e.preventDefault(); setInstalar(e); };
    window.addEventListener('beforeinstallprompt', ouvinte);
    return () => window.removeEventListener('beforeinstallprompt', ouvinte);
  }, []);

  const clienteAtivo = useMemo(
    () => estado.clientes.find((c) => c.id === estado.clienteAtivoId) || null,
    [estado],
  );
  const clienteExemplo = clienteAtivo || estado.clientes[0];

  useEffect(() => {
    if (!clienteAtivo) { setQr(''); return; }
    QRCode.toDataURL(clienteAtivo.codigo, { width: 336, margin: 1, color: { dark: '#431407', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [clienteAtivo]);

  const dizer = (texto: string, ok: boolean) => setMensagem({ texto, tipo: ok ? 'ok' : 'erro' });

  const criarConta = () => {
    if (nome.trim().length < 2) return dizer('Escreve o teu nome para criar a conta.', false);
    if (contacto.trim().length < 5) return dizer('Escreve um telemóvel ou email para recuperares os selos.', false);
    const existente = estado.clientes.find((c) => c.contacto.toLowerCase() === contacto.trim().toLowerCase());
    if (existente) {
      setEstado({ ...estado, clienteAtivoId: existente.id });
      setMensagem({ texto: `Bem-vindo de volta, ${existente.nome}. Os teus selos estavam guardados.`, tipo: 'ok' });
    } else {
      const novo: Cliente = {
        id: `cliente-${Date.now()}`,
        nome: nome.trim(),
        contacto: contacto.trim(),
        codigo: gerarCodigo(nome),
        selos: 0,
        recompensasProntas: 0,
        recompensasResgatadas: 0,
        historico: [`Conta criada. Cartão do ${estado.negocio.nome} ativo.`],
      };
      setEstado({ ...estado, clientes: [...estado.clientes, novo], clienteAtivoId: novo.id });
      setMensagem({ texto: `Conta criada, ${novo.nome}. Mostra o teu QR em cada visita.`, tipo: 'ok' });
    }
    setVista('cartao');
  };

  const registarVisita = (codigo: string) => {
    const resultado = somarSelo(estado, codigo);
    setEstado(resultado.estado);
    dizer(resultado.mensagem, resultado.ok);
    if (resultado.ok) setCodigoVisita('');
  };

  const resgatarCliente = (id: string) => {
    const resultado = resgatar(estado, id);
    setEstado(resultado.estado);
    dizer(resultado.mensagem, resultado.ok);
  };

  const guardarNegocio = (campo: string, valor: string) => {
    setEstado((atual) => ({
      ...atual,
      negocio: {
        ...atual.negocio,
        [campo]: campo === 'selosNecessarios' ? Math.min(20, Math.max(2, Number(valor) || 8)) : valor,
      },
    }));
  };

  const reporExemplo = () => {
    setEstado(estadoExemplo);
    setMensagem({ texto: 'Exemplo reposto. Café da Praça, Maria e João outra vez como no início.', tipo: 'info' });
    setVista('inicio');
  };

  return (
    <div className="pagina">
      <header className="topo">
        <div className="marca">
          <img src="/icon-192.png" alt="" />
          <div>Selo Digital<small>Fidelidade digital, sem Wallet</small></div>
        </div>
        {instalar && (
          <button className="botao secundario pequeno" onClick={() => {
            const evento = instalar as unknown as { prompt: () => void };
            evento.prompt();
            setInstalar(null);
          }}>Instalar a app</button>
        )}
      </header>

      {mensagem && <div className={`aviso ${mensagem.tipo}`} role="status">{mensagem.texto}</div>}

      {vista === 'inicio' && (
        <>
          <section className="heroi">
            <div>
              <span className="etiqueta">Para cafés, barbearias e restaurantes</span>
              <h1>O cartão de selos que vive no <span className="destaque">telemóvel</span> do cliente.</h1>
              <p className="subtitulo">
                Sem papel perdido, sem Apple Wallet, sem app da loja. O cliente cria uma conta rápida,
                mostra o QR em cada visita e vê os selos a crescer até à recompensa.
              </p>
              <div className="acoes">
                <button className="botao" onClick={() => setVista('cartao')}>Criar a minha conta</button>
                <button className="botao secundario" onClick={() => setVista('negocio')}>Sou o negócio</button>
              </div>
            </div>
            <div className="telemovel" aria-label="Exemplo do cartão no telemóvel">
              <div className="ecra">
                <p className="saudacao">Olá,</p>
                <p className="nome-cliente">{clienteExemplo.nome}</p>
                <CartaoSelos estado={estado} cliente={clienteExemplo} />
                <div className="qr-caixa">
                  <strong>Mostra este QR na caixa</strong>
                  <p className="codigo">{clienteExemplo.codigo}</p>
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
                <p>Nome, número de selos e recompensa. Por exemplo, oito cafés valem um café grátis.</p>
              </article>
              <article className="passo">
                <div className="numero">2</div>
                <h3>O cliente cria conta rápida</h3>
                <p>Nome e telemóvel ou email. Recebe logo o cartão digital com o seu QR pessoal.</p>
              </article>
              <article className="passo">
                <div className="numero">3</div>
                <h3>Cada visita soma um selo</h3>
                <p>Na caixa, o negócio regista o código. Cartão completo, recompensa resgatada, cartão novo.</p>
              </article>
            </div>
          </section>
        </>
      )}

      {vista === 'cartao' && (
        <section className="seccao">
          <h2>O meu cartão</h2>
          {!clienteAtivo ? (
            <div className="painel">
              <p className="subtitulo">Conta rápida, sem palavra-passe neste protótipo. Serve para os selos ficarem ligados a ti e poderes recuperá-los.</p>
              <label className="campo"><span>O teu nome</span>
                <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Exemplo: Ana Costa" autoComplete="name" />
              </label>
              <label className="campo"><span>Telemóvel ou email</span>
                <input value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder="Exemplo: 912 345 678" autoComplete="email" />
              </label>
              <button className="botao" onClick={criarConta}>Criar conta e ver o cartão</button>
              <div className="aviso info">Queres só experimentar? Cria uma conta com um nome qualquer e depois vai a Negócio para somares selos a ti próprio.</div>
            </div>
          ) : (
            <div className="grelha">
              <div className="painel">
                <p className="saudacao" style={{ color: 'var(--suave)', fontWeight: 600, marginTop: 0 }}>Olá,</p>
                <h2>{clienteAtivo.nome}</h2>
                <CartaoSelos estado={estado} cliente={clienteAtivo} />
                {clienteAtivo.recompensasProntas > 0 && (
                  <div className="acoes">
                    <button className="botao" onClick={() => resgatarCliente(clienteAtivo.id)}>
                      Resgatar: {estado.negocio.recompensa}
                    </button>
                  </div>
                )}
                <ul className="historico">
                  {clienteAtivo.historico.map((linha, i) => <li key={i}>{linha}</li>)}
                </ul>
              </div>
              <div className="painel" style={{ textAlign: 'center' }}>
                <h3>Mostra este QR na caixa</h3>
                {qr ? <img src={qr} alt={`Código QR de ${clienteAtivo.nome}`} width={220} height={220} /> : <p>A gerar o QR…</p>}
                <p className="codigo">{clienteAtivo.codigo}</p>
                <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                  O negócio lê o QR ou escreve o código e o selo entra na hora.
                </p>
                <button className="botao secundario pequeno" onClick={() => setEstado({ ...estado, clienteAtivoId: null })}>
                  Terminar sessão neste aparelho
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {vista === 'negocio' && (
        <section className="seccao">
          <h2>Vista do negócio</h2>
          <div className="grelha">
            <div className="painel">
              <h3>O teu cartão de selos</h3>
              <label className="campo"><span>Nome do negócio</span>
                <input value={estado.negocio.nome} onChange={(e) => guardarNegocio('nome', e.target.value)} />
              </label>
              <label className="campo"><span>Categoria</span>
                <select value={estado.negocio.categoria} onChange={(e) => guardarNegocio('categoria', e.target.value)}>
                  <option>Café de bairro</option>
                  <option>Barbearia</option>
                  <option>Restaurante</option>
                  <option>Padaria</option>
                  <option>Loja local</option>
                </select>
              </label>
              <label className="campo"><span>Selos para a recompensa</span>
                <input type="number" min={2} max={20} value={estado.negocio.selosNecessarios}
                  onChange={(e) => guardarNegocio('selosNecessarios', e.target.value)} />
              </label>
              <label className="campo"><span>Recompensa</span>
                <input value={estado.negocio.recompensa} onChange={(e) => guardarNegocio('recompensa', e.target.value)} />
              </label>
            </div>
            <div className="painel">
              <h3>Registar visita</h3>
              <p style={{ color: 'var(--suave)', lineHeight: 1.55 }}>
                Lê o QR do cliente com a câmara, numa fase seguinte. Neste protótipo, escreve o código
                ou usa a leitura simulada num cliente da lista.
              </p>
              <label className="campo"><span>Código do cliente</span>
                <input value={codigoVisita} onChange={(e) => setCodigoVisita(e.target.value)}
                  placeholder="Exemplo: SELOS-MARIA-4821" autoCapitalize="characters" />
              </label>
              <button className="botao" onClick={() => registarVisita(codigoVisita)}>Somar um selo</button>
            </div>
          </div>

          <div className="painel">
            <h3>Clientes</h3>
            <div className="lista-clientes">
              {estado.clientes.map((cliente) => (
                <div className="cliente-linha" key={cliente.id}>
                  <div className="info">
                    <strong>{cliente.nome}</strong>{' '}
                    {cliente.recompensasProntas > 0 && <span className="insignia">Recompensa pronta</span>}
                    <div>{cliente.selos} de {estado.negocio.selosNecessarios} selos · {cliente.codigo}</div>
                    <div>{cliente.recompensasResgatadas} recompensas resgatadas</div>
                  </div>
                  <div className="acoes" style={{ marginTop: 0 }}>
                    <button className="botao secundario pequeno" onClick={() => registarVisita(cliente.codigo)}>
                      Leitura simulada, somar selo
                    </button>
                    {cliente.recompensasProntas > 0 && (
                      <button className="botao pequeno" onClick={() => resgatarCliente(cliente.id)}>Resgatar</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="rodape">
        <p>
          <strong>Protótipo honesto:</strong> os dados vivem só neste aparelho, sem recolha nem contas reais.
          Contas verdadeiras, sincronização entre telemóveis e leitura de QR pela câmara entram numa fase
          seguinte, com base de dados e regras de segurança como na Medicação Diária.
        </p>
        <button className="botao secundario pequeno" onClick={reporExemplo}>Repor o exemplo</button>
      </footer>

      <nav className="navegacao" aria-label="Navegação principal">
        <button className={vista === 'inicio' ? 'ativo' : ''} onClick={() => setVista('inicio')}>Início</button>
        <button className={vista === 'cartao' ? 'ativo' : ''} onClick={() => setVista('cartao')}>O meu cartão</button>
        <button className={vista === 'negocio' ? 'ativo' : ''} onClick={() => setVista('negocio')}>Negócio</button>
      </nav>
    </div>
  );
}
