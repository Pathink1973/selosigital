export interface Negocio {
  nome: string;
  selosNecessarios: number;
  recompensa: string;
  categoria: string;
}

export interface Cliente {
  id: string;
  nome: string;
  contacto: string;
  codigo: string;
  selos: number;
  recompensasProntas: number;
  recompensasResgatadas: number;
  historico: string[];
}

export interface Estado {
  negocio: Negocio;
  clientes: Cliente[];
  clienteAtivoId: string | null;
}

export const estadoExemplo: Estado = {
  negocio: {
    nome: 'Café da Praça',
    selosNecessarios: 8,
    recompensa: 'Um café grátis',
    categoria: 'Café de bairro',
  },
  clientes: [
    {
      id: 'exemplo-maria',
      nome: 'Maria Sousa',
      contacto: 'maria@exemplo.pt',
      codigo: 'SELOS-MARIA-4821',
      selos: 5,
      recompensasProntas: 0,
      recompensasResgatadas: 1,
      historico: ['Visita registada no Café da Praça'],
    },
    {
      id: 'exemplo-joao',
      nome: 'João Pereira',
      contacto: '912 000 000',
      codigo: 'SELOS-JOAO-7315',
      selos: 8,
      recompensasProntas: 1,
      recompensasResgatadas: 0,
      historico: ['Cartão completo, recompensa pronta'],
    },
  ],
  clienteAtivoId: null,
};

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

export function somarSelo(estado: Estado, codigo: string): { estado: Estado; mensagem: string; ok: boolean } {
  const limpo = codigo.trim().toUpperCase();
  const cliente = estado.clientes.find((c) => c.codigo.toUpperCase() === limpo);
  if (!cliente) return { estado, ok: false, mensagem: 'Código não encontrado. Confirma o código do cliente.' };
  if (cliente.recompensasProntas > 0) {
    return { estado, ok: false, mensagem: `${cliente.nome} já tem uma recompensa pronta. Resgata primeiro e o cartão recomeça.` };
  }
  const novosSelos = cliente.selos + 1;
  const completo = novosSelos >= estado.negocio.selosNecessarios;
  const atualizado: Cliente = {
    ...cliente,
    selos: completo ? estado.negocio.selosNecessarios : novosSelos,
    recompensasProntas: completo ? cliente.recompensasProntas + 1 : cliente.recompensasProntas,
    historico: [
      completo ? `Cartão completo no ${estado.negocio.nome}, recompensa pronta` : `Visita registada no ${estado.negocio.nome}`,
      ...cliente.historico,
    ].slice(0, 12),
  };
  return {
    estado: { ...estado, clientes: estado.clientes.map((c) => (c.id === cliente.id ? atualizado : c)) },
    ok: true,
    mensagem: completo
      ? `Cartão completo. ${cliente.nome} ganhou: ${estado.negocio.recompensa}.`
      : `Selo registado para ${cliente.nome}. Faltam ${estado.negocio.selosNecessarios - novosSelos}.`,
  };
}

export function resgatar(estado: Estado, clienteId: string): { estado: Estado; mensagem: string; ok: boolean } {
  const cliente = estado.clientes.find((c) => c.id === clienteId);
  if (!cliente || cliente.recompensasProntas < 1) {
    return { estado, ok: false, mensagem: 'Ainda não há recompensa pronta para resgatar.' };
  }
  const atualizado: Cliente = {
    ...cliente,
    selos: 0,
    recompensasProntas: cliente.recompensasProntas - 1,
    recompensasResgatadas: cliente.recompensasResgatadas + 1,
    historico: [`Recompensa resgatada: ${estado.negocio.recompensa}. Cartão novo a começar.`, ...cliente.historico].slice(0, 12),
  };
  return {
    estado: { ...estado, clientes: estado.clientes.map((c) => (c.id === cliente.id ? atualizado : c)) },
    ok: true,
    mensagem: `Recompensa entregue a ${cliente.nome}. O cartão recomeçou do zero.`,
  };
}
