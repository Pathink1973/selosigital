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
