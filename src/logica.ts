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
  if (m.includes('promo_code') || m.includes('codigo do negocio') || m.includes('código do negócio')) return 'Esse código de negócio já está a ser usado. Escolhe outro código.';
  return 'Algo correu mal. Tenta outra vez daqui a pouco.';
}
