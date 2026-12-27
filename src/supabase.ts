import { createClient } from '@supabase/supabase-js';

// Configuracao publica do projeto Supabase "Selo Digital App" (eu-west-1).
// A publishable key e segura para o browser: o acesso aos dados e controlado
// pelas regras RLS na base de dados. Nunca colocar aqui a secret key.
const SUPABASE_URL = 'https://gzjigcxrrulftnkudooo.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wF9XO2Of8w2EDfbKRFcNuw_1V6D7xQV';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    // Sessao guardada no aparelho: recarregar a pagina ou reabrir a app
    // instalada nao pede entrada outra vez.
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'selo-digital-auth',
  },
});

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  stamps_needed: number;
  reward: string;
  promo_code: string | null;
  created_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  display_name: string;
  code: string;
  created_at: string;
}

export interface Card {
  id: string;
  business_id: string;
  customer_id: string;
  stamps: number;
  rewards_ready: number;
  updated_at: string;
}

export interface CardWithBusiness extends Card {
  businesses: Business | null;
}

export interface CardWithCustomer extends Card {
  customers: { display_name: string; code: string; created_at: string } | null;
}

export interface PromoCode {
  id: string;
  business_id: string;
  code: string;
  active: boolean;
  created_at: string;
}

export interface StampEvent {
  card_id: string;
  kind: string;
  created_at: string;
}

export interface CodigoResgateGerado {
  codigo: string;
  expira_em: string;
}

export interface ResultadoCodigoResgate {
  estado: string;
  cliente: string | null;
  oferta: string | null;
  expira_em?: string | null;
  ofertas_restantes?: number | null;
}
