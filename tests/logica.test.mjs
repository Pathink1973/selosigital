// Teste do fluxo de selos com dados ficticios, sem dependencias.
// Replica as regras de src/logica.ts em JavaScript simples para correr com node.
// Regra: ao completar os selos necessarios, soma um premio pronto e volta a zero.
import assert from 'node:assert';

function somarSelo(stamps, rewardsReady, stampsNeeded) {
  const novos = stamps + 1;
  if (novos >= stampsNeeded) return { stamps: 0, rewards_ready: rewardsReady + 1, completou: true };
  return { stamps: novos, rewards_ready: rewardsReady, completou: false };
}

let estado = { stamps: 0, rewards_ready: 0 };
for (let i = 0; i < 7; i++) {
  estado = somarSelo(estado.stamps, estado.rewards_ready, 8);
  assert.equal(estado.completou, false);
}
assert.equal(estado.stamps, 7);
estado = somarSelo(estado.stamps, estado.rewards_ready, 8);
assert.equal(estado.completou, true, 'oitavo selo completa o cartao');
assert.equal(estado.stamps, 0, 'cartao volta a zero');
assert.equal(estado.rewards_ready, 1, 'premio pronto soma um');
estado = { stamps: estado.stamps, rewards_ready: estado.rewards_ready - 1 };
assert.equal(estado.rewards_ready, 0);
for (let i = 0; i < 16; i++) estado = somarSelo(estado.stamps, estado.rewards_ready, 8);
assert.equal(estado.rewards_ready, 2);
assert.equal(estado.stamps, 0);
console.log('Fluxo de selos ate premio, resgate e novo ciclo: OK');

// Codigo do cliente: nunca passa 16 caracteres, mesmo com nomes longos.
function gerarCodigo(nome) {
  const base = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'CLI';
  const numero = Math.floor(1000 + Math.random() * 9000);
  return `SELOS-${base}-${numero}`;
}
for (const nome of ['Cliente Teste', 'Maria Francisca Albuquerque', 'João', 'Ana', '', '123 !!!', 'Érica Úrsula']) {
  for (let i = 0; i < 50; i++) {
    const codigo = gerarCodigo(nome);
    assert.ok(codigo.length >= 6 && codigo.length <= 16, `codigo dentro do limite: ${codigo}`);
    assert.match(codigo, /^SELOS-[A-Z]{1,5}-\d{4}$/);
  }
}
assert.equal(gerarCodigo('Cliente Teste').slice(0, 12), 'SELOS-CLIEN-');

// Codigo do negocio: normalizacao e validacao 6 a 24.
function normalizarCodigoNegocio(codigo) {
  return codigo.trim().toUpperCase().replace(/\s+/g, '-');
}
function validarCodigoNegocio(codigo) {
  const n = normalizarCodigoNegocio(codigo);
  if (!n) return 'vazio';
  if (n.length < 6 || n.length > 24) return 'tamanho';
  if (!/^[A-Z0-9-]+$/.test(n)) return 'formato';
  if (n.startsWith('-') || n.endsWith('-')) return 'hifen';
  return null;
}
assert.equal(normalizarCodigoNegocio(' labbuguer-promo '), 'LABBUGUER-PROMO');
assert.equal(validarCodigoNegocio('LABBUGUER-PROMO'), null);
assert.equal(validarCodigoNegocio('cafe praca'), null);
assert.ok(validarCodigoNegocio('ABC'));
assert.ok(validarCodigoNegocio('A'.repeat(25)));
assert.ok(validarCodigoNegocio('CAFE_PROMO!'));
assert.ok(validarCodigoNegocio('-CAFEPROMO'));
console.log('Codigo do cliente ate 16 caracteres e codigo do negocio: OK');

// Tema: escolha guardada ganha, sem escolha segue o sistema.
function resolverTema(guardado, sistemaPrefereClaro) {
  if (guardado === 'claro' || guardado === 'escuro') return guardado;
  return sistemaPrefereClaro ? 'claro' : 'escuro';
}
assert.equal(resolverTema('claro', false), 'claro');
assert.equal(resolverTema('escuro', true), 'escuro');
assert.equal(resolverTema(null, true), 'claro');
assert.equal(resolverTema(null, false), 'escuro');
assert.equal(resolverTema('outra-coisa', true), 'claro');
console.log('Tema claro e escuro: OK');

// QR nos dois sentidos: link de adesao e extracao de codigos.
function linkAdesao(codigo, origem) {
  return `${origem.replace(/\/+$/, '')}/?codigo=${encodeURIComponent(normalizarCodigoNegocio(codigo))}`;
}
function extrairCodigoNegocio(texto) {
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
function extrairCodigoCliente(texto) {
  const bruto = (texto || '').trim();
  if (!bruto) return null;
  let candidato = bruto;
  try {
    const url = new URL(bruto);
    candidato = url.searchParams.get('cliente') || url.searchParams.get('code') || bruto;
  } catch { /* texto simples */ }
  const encontrado = candidato.toUpperCase().match(/SELOS-[A-Z]{1,5}-\d{4}/);
  return encontrado ? encontrado[0] : null;
}
const link = linkAdesao('LABBUGUER-PROMO', 'https://selo-digital-beta.vercel.app');
assert.equal(link, 'https://selo-digital-beta.vercel.app/?codigo=LABBUGUER-PROMO');
assert.equal(extrairCodigoNegocio(link), 'LABBUGUER-PROMO');
assert.equal(extrairCodigoNegocio('?codigo=cafe-promo'), 'CAFE-PROMO');
assert.equal(extrairCodigoNegocio('https://exemplo.pt/?outro=1'), null);
assert.equal(extrairCodigoNegocio(''), null);
assert.equal(extrairCodigoCliente('SELOS-CLIEN-3669'), 'SELOS-CLIEN-3669');
assert.equal(extrairCodigoCliente(' selos-maria-4821 '), 'SELOS-MARIA-4821');
assert.equal(extrairCodigoCliente('https://selo-digital-beta.vercel.app/?cliente=SELOS-ANA-1234'), 'SELOS-ANA-1234');
assert.equal(extrairCodigoCliente('LABBUGUER-PROMO'), null, 'codigo do negocio nao e codigo de cliente');
assert.equal(extrairCodigoCliente('https://exemplo.pt/'), null);
assert.equal(extrairCodigoCliente(''), null);
console.log('QR de adesao e leitura do QR do cliente: OK');

// Codigo promocional: mesmas regras de formato do codigo principal.
function validarCodigoPromocional(codigo) {
  const n = normalizarCodigoNegocio(codigo);
  if (!n) return 'vazio';
  if (n.length < 6 || n.length > 24) return 'tamanho';
  if (!/^[A-Z0-9-]+$/.test(n)) return 'formato';
  if (n.startsWith('-') || n.endsWith('-')) return 'hifen';
  return null;
}
assert.equal(validarCodigoPromocional('NATAL2026'), null);
assert.equal(validarCodigoPromocional(' lab-natal '), null);
assert.ok(validarCodigoPromocional('ABC'));
assert.ok(validarCodigoPromocional('CODIGO_PROMO!'));
assert.ok(validarCodigoPromocional('PROMO-'));
assert.equal(extrairCodigoNegocio(linkAdesao('NATAL2026', 'https://selo-digital-beta.vercel.app')), 'NATAL2026');
console.log('Codigo promocional e QR de adesao promocional: OK');

// Entrada: validacao de email e mensagens de erro claras.
function validarEmail(email) {
  const limpo = email.trim().toLowerCase();
  if (!limpo) return 'vazio';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpo)) return 'invalido';
  return null;
}
assert.equal(validarEmail('ana@email.pt'), null);
assert.equal(validarEmail('  ANA@EMAIL.PT '), null);
assert.ok(validarEmail('ana@email'));
assert.ok(validarEmail('ana email.pt'));
assert.ok(validarEmail(''));
console.log('Validacao de email da entrada: OK');

// Procura e ordem da lista de negocios: aderidos primeiro, sem acentos.
function normalizarTextoProcura(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
function negocioCorrespondeProcura(negocio, procura) {
  const termo = normalizarTextoProcura(procura);
  if (!termo) return true;
  const texto = normalizarTextoProcura(`${negocio.name} ${negocio.category}`);
  return termo.split(/\s+/).every((parte) => texto.includes(parte));
}
function ordenarNegocios(negocios, idsComCartao) {
  return [...negocios].sort((a, b) => Number(idsComCartao.has(b.id)) - Number(idsComCartao.has(a.id)));
}
const lista = [
  { id: '1', name: 'Padaria Trigo', category: 'Padaria' },
  { id: '2', name: 'Café da Praça', category: 'Café de bairro' },
  { id: '3', name: 'Lab Burguer', category: 'Hamburgueria' },
];
assert.equal(negocioCorrespondeProcura(lista[1], 'cafe praca'), true);
assert.equal(negocioCorrespondeProcura(lista[2], 'hamburgueria'), true);
assert.equal(negocioCorrespondeProcura(lista[0], 'cafe'), false);
assert.equal(negocioCorrespondeProcura(lista[0], ''), true);
assert.deepEqual(ordenarNegocios(lista, new Set(['3'])).map((n) => n.id), ['3', '1', '2']);
assert.deepEqual(ordenarNegocios(lista, new Set()).map((n) => n.id), ['1', '2', '3']);
console.log('Procura e ordem da lista de negocios: OK');

// Confirmacao de selo somado, normal e com cartao completo.
function textoConfirmacaoSelo(nomeCliente, estado, stampsNeeded, premio) {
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
assert.equal(textoConfirmacaoSelo('Ana', { stamps: 9, rewards_ready: 0, completou: false }, 10, 'Um café grátis').titulo, '✓ Adicionado');
assert.match(textoConfirmacaoSelo('Ana', { stamps: 9, rewards_ready: 0, completou: false }, 10, 'Um café grátis').detalhe, /Falta 1 selo/);
const completo = textoConfirmacaoSelo('Ana', somarSelo(9, 0, 10), 10, 'Um hambúrguer grátis');
assert.equal(completo.titulo, '✓ Adicionado. Cartão completo');
assert.match(completo.detalhe, /já pode reclamar a oferta: Um hambúrguer grátis/);
assert.match(completo.detalhe, /0 de 10 selos/);
console.log('Confirmacao Adicionado e cartao completo: OK');

// Analise e codigo de resgate: regras puras replicadas.
function chaveDiaLisboa(data) {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(data);
  const valor = (tipo) => partes.find((parte) => parte.type === tipo)?.value || '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}
function resumirAnalise(cartoes, eventos, agora) {
  const porCartao = {};
  for (const cartao of cartoes) porCartao[cartao.id] = { visitas: 0, ultimaVisita: null };
  let selosDados = 0; let ofertasResgatadas = 0; const selosPorDia = new Map();
  for (const evento of eventos) {
    if (evento.kind === 'stamp') {
      selosDados += 1;
      const chave = chaveDiaLisboa(new Date(evento.created_at));
      selosPorDia.set(chave, (selosPorDia.get(chave) || 0) + 1);
      const resumo = porCartao[evento.card_id];
      if (resumo) { resumo.visitas += 1; if (!resumo.ultimaVisita || evento.created_at > resumo.ultimaVisita) resumo.ultimaVisita = evento.created_at; }
    } else if (evento.kind === 'redeem') ofertasResgatadas += 1;
  }
  const [ano, mes, dia] = chaveDiaLisboa(agora).split('-').map(Number);
  const ultimos14Dias = [];
  for (let atras = 13; atras >= 0; atras--) {
    const data = new Date(Date.UTC(ano, mes - 1, dia - atras, 12));
    const chave = data.toISOString().slice(0, 10);
    ultimos14Dias.push({ chave, rotulo: String(data.getUTCDate()), selos: selosPorDia.get(chave) || 0 });
  }
  return { clientes: cartoes.length, selosDados, ofertasResgatadas, ofertasProntas: cartoes.reduce((t, c) => t + c.rewards_ready, 0), ultimos14Dias, porCartao };
}
const agoraTeste = new Date('2026-12-27T16:00:00Z');
const analiseTeste = resumirAnalise(
  [{ id: 'a', rewards_ready: 1 }, { id: 'b', rewards_ready: 0 }],
  [
    { card_id: 'a', kind: 'stamp', created_at: '2026-12-27T10:00:00Z' },
    { card_id: 'a', kind: 'stamp', created_at: '2026-12-26T10:00:00Z' },
    { card_id: 'b', kind: 'stamp', created_at: '2026-12-20T10:00:00Z' },
    { card_id: 'a', kind: 'redeem', created_at: '2026-12-27T11:00:00Z' },
  ],
  agoraTeste,
);
assert.equal(analiseTeste.clientes, 2);
assert.equal(analiseTeste.selosDados, 3);
assert.equal(analiseTeste.ofertasResgatadas, 1);
assert.equal(analiseTeste.ofertasProntas, 1);
assert.equal(analiseTeste.ultimos14Dias.length, 14);
assert.equal(analiseTeste.ultimos14Dias[13].selos, 1, 'hoje com um selo');
assert.equal(analiseTeste.ultimos14Dias[12].selos, 1, 'ontem com um selo');
assert.equal(analiseTeste.ultimos14Dias[0].selos, 0, 'dia sem selos a zero');
assert.equal(analiseTeste.porCartao.a.visitas, 2);
assert.equal(analiseTeste.porCartao.b.visitas, 1);
function textoUltimaVisita(iso, agora) {
  if (!iso) return 'ainda sem visitas registadas';
  const dias = Math.round((Date.parse(`${chaveDiaLisboa(agora)}T12:00:00Z`) - Date.parse(`${chaveDiaLisboa(new Date(iso))}T12:00:00Z`)) / 86400000);
  if (dias <= 0) return 'última visita hoje';
  if (dias === 1) return 'última visita ontem';
  return `última visita há ${dias} dias`;
}
assert.equal(textoUltimaVisita('2026-12-27T09:00:00Z', agoraTeste), 'última visita hoje');
assert.equal(textoUltimaVisita('2026-12-26T09:00:00Z', agoraTeste), 'última visita ontem');
assert.equal(textoUltimaVisita('2026-12-20T09:00:00Z', agoraTeste), 'última visita há 7 dias');
assert.equal(textoUltimaVisita(null, agoraTeste), 'ainda sem visitas registadas');
const normalizarCodigoResgate = (codigo) => (codigo || '').replace(/\D/g, '').slice(0, 8);
const formatarCodigoResgate = (codigo) => { const limpo = normalizarCodigoResgate(codigo); return limpo.length > 4 ? `${limpo.slice(0, 4)} ${limpo.slice(4)}` : limpo; };
assert.equal(normalizarCodigoResgate('1234 5678'), '12345678');
assert.equal(normalizarCodigoResgate('abc123456789'), '12345678');
assert.equal(formatarCodigoResgate('12345678'), '1234 5678');
assert.equal(formatarCodigoResgate('0012'), '0012');
console.log('Analise do negocio e codigo de resgate: OK');

// Detalhe do cliente: so eventos do cartao, media, grafico e historico.
function resumirDetalheCliente(cartaoId, eventos, agora) {
  const doCartao = eventos
    .filter((evento) => evento.card_id === cartaoId && (evento.kind === 'stamp' || evento.kind === 'redeem'))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const visitasEventos = doCartao.filter((evento) => evento.kind === 'stamp');
  const analise = resumirAnalise([{ id: cartaoId, rewards_ready: 0 }], doCartao, agora);
  let mediaDiasEntreVisitas = null;
  if (visitasEventos.length >= 2) {
    mediaDiasEntreVisitas = (Date.parse(visitasEventos[visitasEventos.length - 1].created_at) - Date.parse(visitasEventos[0].created_at)) / 86400000 / (visitasEventos.length - 1);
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
const eventosDetalhe = [
  { card_id: 'a', kind: 'stamp', created_at: '2026-12-23T10:00:00Z' },
  { card_id: 'a', kind: 'stamp', created_at: '2026-12-25T10:00:00Z' },
  { card_id: 'a', kind: 'redeem', created_at: '2026-12-25T11:00:00Z' },
  { card_id: 'a', kind: 'stamp', created_at: '2026-12-27T10:00:00Z' },
  { card_id: 'b', kind: 'stamp', created_at: '2026-12-27T12:00:00Z' },
];
const detalheTeste = resumirDetalheCliente('a', eventosDetalhe, agoraTeste);
assert.equal(detalheTeste.visitas, 3, 'visitas so do cartao');
assert.equal(detalheTeste.ofertasResgatadas, 1);
assert.equal(detalheTeste.ultimaVisita, '2026-12-27T10:00:00Z');
assert.equal(detalheTeste.mediaDiasEntreVisitas, 2, 'media de dois em dois dias');
assert.equal(detalheTeste.ultimos14Dias.length, 14);
assert.equal(detalheTeste.ultimos14Dias[13].selos, 1);
assert.equal(detalheTeste.ultimos14Dias[11].selos, 1);
assert.equal(detalheTeste.historico[0].kind, 'stamp', 'historico do mais recente');
assert.equal(detalheTeste.totalHistorico, 4);
const muitosEventos = Array.from({ length: 25 }, (_, i) => ({
  card_id: 'a', kind: 'stamp',
  created_at: new Date(Date.UTC(2026, 11, 1 + i, 10)).toISOString(),
}));
const detalheMuitos = resumirDetalheCliente('a', muitosEventos, agoraTeste);
assert.equal(detalheMuitos.historico.length, 20, 'historico limitado a 20');
assert.equal(detalheMuitos.totalHistorico, 25);
const detalheUmaVisita = resumirDetalheCliente('a', [eventosDetalhe[0]], agoraTeste);
assert.equal(detalheUmaVisita.mediaDiasEntreVisitas, null, 'sem media com uma visita');
console.log('Detalhe do cliente: OK');

// NFC: link «o meu cartao» e extracao, sem confundir com adesao.
function linkCartao(codigo, origem) {
  return `${origem.replace(/\/+$/, '')}/?cartao=${encodeURIComponent(normalizarCodigoNegocio(codigo))}`;
}
function extrairCodigoCartao(texto) {
  const bruto = (texto || '').trim();
  if (!bruto) return null;
  let candidato = '';
  try { candidato = new URL(bruto).searchParams.get('cartao') || ''; } catch {
    if (bruto.startsWith('?') || bruto.includes('cartao=')) {
      candidato = new URLSearchParams(bruto.replace(/^\?/, '')).get('cartao') || '';
    }
  }
  const codigo = normalizarCodigoNegocio(candidato);
  return validarCodigoNegocio(codigo) ? null : codigo;
}
assert.equal(linkCartao('LABBURGUER-PROMO', 'https://selo-digital-beta.vercel.app'), 'https://selo-digital-beta.vercel.app/?cartao=LABBURGUER-PROMO');
assert.equal(extrairCodigoCartao(linkCartao('cafe-promo', 'https://exemplo.pt')), 'CAFE-PROMO');
assert.equal(extrairCodigoCartao('?cartao=cafe-promo'), 'CAFE-PROMO');
assert.equal(extrairCodigoCartao('https://exemplo.pt/?codigo=CAFE-PROMO'), null, 'adesao nao e cartao');
assert.equal(extrairCodigoNegocio('https://exemplo.pt/?cartao=CAFE-PROMO'), null, 'cartao nao e adesao');
assert.equal(extrairCodigoCartao(''), null);
console.log('Links NFC de adesao e cartao: OK');
