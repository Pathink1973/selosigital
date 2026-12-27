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
