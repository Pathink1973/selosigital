// Teste do fluxo de selos com dados ficticios, sem dependencias.
// Replica as regras de src/logica.ts em JavaScript simples para correr com node.
import assert from 'node:assert';

function somar(cliente, total) {
  if (cliente.recompensasProntas > 0) return { ok: false, cliente };
  const selos = cliente.selos + 1;
  const completo = selos >= total;
  return {
    ok: true,
    cliente: {
      ...cliente,
      selos: completo ? total : selos,
      recompensasProntas: completo ? cliente.recompensasProntas + 1 : cliente.recompensasProntas,
    },
  };
}

function resgatar(cliente) {
  if (cliente.recompensasProntas < 1) return { ok: false, cliente };
  return {
    ok: true,
    cliente: { ...cliente, selos: 0, recompensasProntas: cliente.recompensasProntas - 1, recompensasResgatadas: cliente.recompensasResgatadas + 1 },
  };
}

let cliente = { nome: 'Teste', selos: 0, recompensasProntas: 0, recompensasResgatadas: 0 };
for (let i = 0; i < 8; i++) {
  const r = somar(cliente, 8);
  assert.equal(r.ok, true);
  cliente = r.cliente;
}
assert.equal(cliente.selos, 8);
assert.equal(cliente.recompensasProntas, 1);
assert.equal(somar(cliente, 8).ok, false, 'nao soma com recompensa pronta');
const resgate = resgatar(cliente);
assert.equal(resgate.ok, true);
assert.equal(resgate.cliente.selos, 0);
assert.equal(resgate.cliente.recompensasResgatadas, 1);
console.log('Fluxo de selos ate recompensa e resgate: OK');
