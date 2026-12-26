// Regras puras do cartao de selos, partilhadas pela interface e pelos testes.

export function gerarCodigo(nome: string): string {
  const base = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 8)
    .toUpperCase() || 'CLIENTE';
  const numero = Math.floor(1000 + Math.random() * 9000);
  return `SELOS-${base}-${numero}`;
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

export function traduzirErro(mensagem: string): string {
  const m = mensagem.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email ou palavra-passe incorretos. Confirma e tenta outra vez.';
  if (m.includes('email not confirmed')) return 'A conta ainda não foi confirmada. Abre o email de confirmação que te enviamos e depois entra.';
  if (m.includes('already registered') || m.includes('already exists')) return 'Já existe uma conta com este email. Entra com a tua palavra-passe.';
  if (m.includes('password should be at least')) return 'A palavra-passe é demasiado curta. Usa pelo menos 6 caracteres.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiadas tentativas seguidas. Espera um minuto e tenta outra vez.';
  if (m.includes('invalid email')) return 'Este email não parece válido. Confirma o endereço.';
  return 'Algo correu mal. Tenta outra vez daqui a pouco.';
}
