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
