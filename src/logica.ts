// Regras puras do cartao de selos, partilhadas pela interface e pelos testes.

export type Tema = 'claro' | 'escuro';

// Escolha guardada no aparelho ganha. Sem escolha, segue o sistema.
export function resolverTema(guardado: string | null, sistemaPrefereClaro: boolean): Tema {
  if (guardado === 'claro' || guardado === 'escuro') return guardado;
  return sistemaPrefereClaro ? 'claro' : 'escuro';
}

export function gerarCodigo(nome: string): string {
  // Maximo 16 caracteres: SELOS (5) + hifen + base (ate 5) + hifen + 4 numeros.
  const base = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 5)
    .toUpperCase() || 'CLI';
  const numero = Math.floor(1000 + Math.random() * 9000);
  return `SELOS-${base}-${numero}`;
}

export function normalizarCodigoNegocio(codigo: string): string {
  return codigo.trim().toUpperCase().replace(/\s+/g, '-');
}

export function validarCodigoNegocio(codigo: string): string | null {
  const normalizado = normalizarCodigoNegocio(codigo);
  if (!normalizado) return 'Escreve o código do negócio.';
  if (normalizado.length < 6 || normalizado.length > 24) {
    return 'O código do negócio precisa de 6 a 24 caracteres.';
  }
  if (!/^[A-Z0-9-]+$/.test(normalizado)) {
    return 'O código do negócio só pode ter letras, números e hífenes.';
  }
  if (normalizado.startsWith('-') || normalizado.endsWith('-')) {
    return 'O código do negócio não pode começar nem acabar com hífen.';
  }
  return null;
}

export function validarCodigoPromocional(codigo: string): string | null {
  const normalizado = normalizarCodigoNegocio(codigo);
  if (!normalizado) return 'Escreve o código promocional.';
  if (normalizado.length < 6 || normalizado.length > 24) {
    return 'O código promocional precisa de 6 a 24 caracteres.';
  }
  if (!/^[A-Z0-9-]+$/.test(normalizado)) {
    return 'O código promocional só pode ter letras, números e hífenes.';
  }
  if (normalizado.startsWith('-') || normalizado.endsWith('-')) {
    return 'O código promocional não pode começar nem acabar com hífen.';
  }
  return null;
}

// Link de adesao que o QR do negocio guarda. Ao abrir, a app le o
// parametro codigo e preenche o campo de adesao do cliente.
export function linkAdesao(codigoNegocio: string, origem: string): string {
  const codigo = normalizarCodigoNegocio(codigoNegocio);
  return `${origem.replace(/\/+$/, '')}/?codigo=${encodeURIComponent(codigo)}`;
}

// Extrai o codigo do negocio de um link de adesao ou de uma query string.
// Devolve null se nao houver codigo valido.
export function extrairCodigoNegocio(texto: string): string | null {
  const bruto = (texto || '').trim();
  if (!bruto) return null;
  let candidato = bruto;
  try {
    const url = new URL(bruto);
    candidato = url.searchParams.get('codigo') || url.searchParams.get('code') || '';
  } catch {
    if (bruto.startsWith('?') || bruto.includes('codigo=')) {
      const params = new URLSearchParams(bruto.replace(/^\?/, ''));
      candidato = params.get('codigo') || params.get('code') || '';
    }
  }
  const codigo = normalizarCodigoNegocio(candidato);
  return validarCodigoNegocio(codigo) ? null : codigo;
}

// Link «o meu cartao» para o autocolante NFC junto a caixa. Ao abrir com
// sessao de cliente, a app mostra o cartao desse negocio com o QR grande.
// Sem sessao, pede entrada e depois cai no cartao.
export function linkCartao(codigoNegocio: string, origem: string): string {
  const codigo = normalizarCodigoNegocio(codigoNegocio);
  return `${origem.replace(/\/+$/, '')}/?cartao=${encodeURIComponent(codigo)}`;
}

// Extrai o codigo do negocio de um link «o meu cartao» ou query string.
export function extrairCodigoCartao(texto: string): string | null {
  const bruto = (texto || '').trim();
  if (!bruto) return null;
  let candidato = '';
  try {
    candidato = new URL(bruto).searchParams.get('cartao') || '';
  } catch {
    if (bruto.startsWith('?') || bruto.includes('cartao=')) {
      candidato = new URLSearchParams(bruto.replace(/^\?/, '')).get('cartao') || '';
    }
  }
  const codigo = normalizarCodigoNegocio(candidato);
  return validarCodigoNegocio(codigo) ? null : codigo;
}

// Extrai o codigo pessoal do cliente do texto lido num QR. Aceita o codigo
// simples guardado hoje, um link com parametro cliente e texto com o codigo
// no meio. Devolve null se nao reconhecer um codigo de cliente.
export function extrairCodigoCliente(texto: string): string | null {
  const bruto = (texto || '').trim();
  if (!bruto) return null;
  let candidato = bruto;
  try {
    const url = new URL(bruto);
    candidato = url.searchParams.get('cliente') || url.searchParams.get('code') || bruto;
  } catch {
    // Texto simples, segue para a procura do padrao.
  }
  const encontrado = candidato.toUpperCase().match(/SELOS-[A-Z]{1,5}-\d{4}/);
  return encontrado ? encontrado[0] : null;
}

export interface EstadoSelos {
  stamps: number;
  rewards_ready: number;
  completou: boolean;
}

// Soma um selo. Ao completar os selos necessarios, soma um premio pronto
// e o cartao volta a zero selos.
export function somarSelo(stamps: number, rewardsReady: number, stampsNeeded: number): EstadoSelos {
  const novos = stamps + 1;
  if (novos >= stampsNeeded) {
    return { stamps: 0, rewards_ready: rewardsReady + 1, completou: true };
  }
  return { stamps: novos, rewards_ready: rewardsReady, completou: false };
}

// Procura na lista de negocios, sem acentos nem maiusculas.
export function normalizarTextoProcura(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export interface NegocioProcuravel {
  id: string;
  name: string;
  category: string;
}

export function negocioCorrespondeProcura(negocio: NegocioProcuravel, procura: string): boolean {
  const termo = normalizarTextoProcura(procura);
  if (!termo) return true;
  const texto = normalizarTextoProcura(`${negocio.name} ${negocio.category}`);
  return termo.split(/\s+/).every((parte) => texto.includes(parte));
}

// Negocios ja aderidos primeiro, ordem original dentro de cada grupo.
export function ordenarNegocios<T extends NegocioProcuravel>(negocios: T[], idsComCartao: Set<string>): T[] {
  return [...negocios].sort((a, b) => Number(idsComCartao.has(b.id)) - Number(idsComCartao.has(a.id)));
}

export interface ConfirmacaoSelo {
  titulo: string;
  detalhe: string;
}

// Texto da confirmacao que o negocio ve logo depois de somar um selo.
export function textoConfirmacaoSelo(
  nomeCliente: string,
  estado: EstadoSelos,
  stampsNeeded: number,
  premio: string,
): ConfirmacaoSelo {
  if (estado.completou) {
    return {
      titulo: '✓ Adicionado. Cartão completo',
      detalhe: `${nomeCliente} já pode reclamar a oferta: ${premio}. Novo cartão a 0 de ${stampsNeeded} selos.`,
    };
  }
  const faltam = stampsNeeded - estado.stamps;
  return {
    titulo: '✓ Adicionado',
    detalhe: `${nomeCliente} tem agora ${estado.stamps} de ${stampsNeeded} selos. ${faltam === 1 ? 'Falta 1 selo' : `Faltam ${faltam} selos`} para a oferta.`,
  };
}

export function validarEmail(email: string): string | null {
  const limpo = email.trim().toLowerCase();
  if (!limpo) return 'Escreve o teu email.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpo)) {
    return 'Este email não parece válido. Confirma o endereço, por exemplo ana@email.pt.';
  }
  return null;
}

export function traduzirErro(mensagem: string): string {
  const m = mensagem.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email ou palavra-passe incorretos. Confirma e tenta outra vez.';
  if (m.includes('email not confirmed')) return 'A conta ainda não foi confirmada. Abre o email de confirmação que te enviamos e depois entra.';
  if (m.includes('already registered') || m.includes('already exists')) return 'Já existe uma conta com este email. Entra com a tua palavra-passe, ou recupera a palavra-passe se a esqueceste.';
  if (m.includes('password should be at least')) return 'A palavra-passe é demasiado curta. Usa pelo menos 6 caracteres.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiadas tentativas seguidas. Espera um minuto e tenta outra vez.';
  if (m.includes('invalid email') || m.includes('unable to validate email')) return 'Este email não parece válido. Confirma o endereço, por exemplo ana@email.pt.';
  if (m.includes('weak password') || m.includes('password is too weak')) return 'A palavra-passe é demasiado fraca. Usa pelo menos 6 caracteres, com letras e números.';
  if (m.includes('same password') || m.includes('different from the old')) return 'A nova palavra-passe tem de ser diferente da atual.';
  if (m.includes('email rate limit') || m.includes('over_email_send_rate_limit')) return 'Enviámos emails a mais em pouco tempo. Espera alguns minutos e tenta outra vez.';
  if (m.includes('otp_expired') || m.includes('token has expired') || m.includes('invalid or has expired')) return 'Este link já não é válido. Pede um novo email de recuperação.';
  if (m.includes('promo_code') || m.includes('codigo do negocio') || m.includes('código do negócio')) return 'Esse código de negócio já está a ser usado. Escolhe outro código.';
  return 'Algo correu mal. Tenta outra vez daqui a pouco.';
}

// Analise do negocio a partir dos eventos reais guardados.
export interface EventoSelo {
  card_id: string;
  kind: 'stamp' | 'redeem' | string;
  created_at: string;
}

export interface DiaAnalise {
  chave: string;
  rotulo: string;
  selos: number;
}

export interface ResumoCliente {
  visitas: number;
  ultimaVisita: string | null;
}

export interface ResumoAnalise {
  clientes: number;
  selosDados: number;
  ofertasResgatadas: number;
  ofertasProntas: number;
  ultimos14Dias: DiaAnalise[];
  porCartao: Record<string, ResumoCliente>;
}

// Chave de dia no fuso de Lisboa, para o grafico nao mudar com o aparelho.
export function chaveDiaLisboa(data: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(data);
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value || '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

export function resumirAnalise(
  cartoes: Array<{ id: string; rewards_ready: number }>,
  eventos: EventoSelo[],
  agora: Date = new Date(),
): ResumoAnalise {
  const porCartao: Record<string, ResumoCliente> = {};
  for (const cartao of cartoes) porCartao[cartao.id] = { visitas: 0, ultimaVisita: null };
  let selosDados = 0;
  let ofertasResgatadas = 0;
  const selosPorDia = new Map<string, number>();
  for (const evento of eventos) {
    if (evento.kind === 'stamp') {
      selosDados += 1;
      const chave = chaveDiaLisboa(new Date(evento.created_at));
      selosPorDia.set(chave, (selosPorDia.get(chave) || 0) + 1);
      const resumo = porCartao[evento.card_id];
      if (resumo) {
        resumo.visitas += 1;
        if (!resumo.ultimaVisita || evento.created_at > resumo.ultimaVisita) {
          resumo.ultimaVisita = evento.created_at;
        }
      }
    } else if (evento.kind === 'redeem') {
      ofertasResgatadas += 1;
    }
  }
  const [ano, mes, dia] = chaveDiaLisboa(agora).split('-').map(Number);
  const ultimos14Dias: DiaAnalise[] = [];
  for (let atras = 13; atras >= 0; atras--) {
    const data = new Date(Date.UTC(ano, mes - 1, dia - atras, 12));
    const chave = data.toISOString().slice(0, 10);
    ultimos14Dias.push({
      chave,
      rotulo: String(data.getUTCDate()),
      selos: selosPorDia.get(chave) || 0,
    });
  }
  return {
    clientes: cartoes.length,
    selosDados,
    ofertasResgatadas,
    ofertasProntas: cartoes.reduce((total, cartao) => total + cartao.rewards_ready, 0),
    ultimos14Dias,
    porCartao,
  };
}

export function textoUltimaVisita(iso: string | null, agora: Date = new Date()): string {
  if (!iso) return 'ainda sem visitas registadas';
  const diaVisita = Date.parse(`${chaveDiaLisboa(new Date(iso))}T12:00:00Z`);
  const diaHoje = Date.parse(`${chaveDiaLisboa(agora)}T12:00:00Z`);
  const dias = Math.round((diaHoje - diaVisita) / 86400000);
  if (dias <= 0) return 'última visita hoje';
  if (dias === 1) return 'última visita ontem';
  return `última visita há ${dias} dias`;
}

// Detalhe de um cliente a partir dos eventos reais do seu cartao.
export interface DetalheCliente {
  visitas: number;
  ofertasResgatadas: number;
  ultimaVisita: string | null;
  mediaDiasEntreVisitas: number | null;
  ultimos14Dias: DiaAnalise[];
  historico: EventoSelo[];
  totalHistorico: number;
}

export function resumirDetalheCliente(
  cartaoId: string,
  eventos: EventoSelo[],
  agora: Date = new Date(),
): DetalheCliente {
  const doCartao = eventos
    .filter((evento) => evento.card_id === cartaoId && (evento.kind === 'stamp' || evento.kind === 'redeem'))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const visitasEventos = doCartao.filter((evento) => evento.kind === 'stamp');
  const analise = resumirAnalise([{ id: cartaoId, rewards_ready: 0 }], doCartao, agora);
  let mediaDiasEntreVisitas: number | null = null;
  if (visitasEventos.length >= 2) {
    const primeira = Date.parse(visitasEventos[0].created_at);
    const ultima = Date.parse(visitasEventos[visitasEventos.length - 1].created_at);
    mediaDiasEntreVisitas = (ultima - primeira) / 86400000 / (visitasEventos.length - 1);
  }
  return {
    visitas: visitasEventos.length,
    ofertasResgatadas: doCartao.filter((evento) => evento.kind === 'redeem').length,
    ultimaVisita: visitasEventos.length ? visitasEventos[visitasEventos.length - 1].created_at : null,
    mediaDiasEntreVisitas,
    ultimos14Dias: analise.ultimos14Dias,
    historico: [...doCartao].reverse().slice(0, 20),
    totalHistorico: doCartao.length,
  };
}

export function textoMediaVisitas(mediaDias: number | null): string {
  if (mediaDias === null) return 'ainda sem média, precisa de duas visitas';
  if (mediaDias < 1) return 'volta mais do que uma vez por dia, em média';
  const dias = Math.round(mediaDias * 10) / 10;
  const texto = dias.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
  return dias === 1 ? 'volta de 1 em 1 dia, em média' : `volta de ${texto} em ${texto} dias, em média`;
}

// Codigo de resgate de uso unico: 8 digitos, mostrado em dois grupos.
export function normalizarCodigoResgate(codigo: string): string {
  return (codigo || '').replace(/\D/g, '').slice(0, 8);
}

export function formatarCodigoResgate(codigo: string): string {
  const limpo = normalizarCodigoResgate(codigo);
  return limpo.length > 4 ? `${limpo.slice(0, 4)} ${limpo.slice(4)}` : limpo;
}

export function textoTempoRestante(segundos: number): string {
  const total = Math.max(0, Math.ceil(segundos));
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  return `${minutos}:${String(resto).padStart(2, '0')}`;
}
