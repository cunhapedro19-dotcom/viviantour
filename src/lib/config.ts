// Configuração global do Viviantourr.
// Sem as variáveis do Supabase o app roda em MODO DEMONSTRAÇÃO
// (dados de exemplo, reservas simuladas no navegador).

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_VIVIAN_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) ?? "";
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_VIVIAN_URL ? process.env.NEXT_PUBLIC_VIVIAN_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ?? "";
export const DEFAULT_WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "5521964372540";
export const OFFICIAL_SITE_URL = "https://viviantour.com.br";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const DEMO_MODE = !isSupabaseConfigured;

function publicSiteUrl() {
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    "http://localhost:3000";

  return url.startsWith("http://") || url.startsWith("https://") ? url : `https://${url}`;
}

export const SITE = {
  name: "Viviantourr",
  tagline: "Hospedagens, passeios e experiências em Arraial do Cabo",
  city: "Arraial do Cabo",
  state: "RJ",
  // NEXT_PUBLIC_SITE_URL deve apontar para o domínio canônico em produção.
  // Os fallbacks permitem que metadata gerada no Vercel continue absoluta.
  url: publicSiteUrl(),
  supportEmail: "contato@viviantourr.com.br",
} as const;

export const DEFAULT_COMMISSION_PERCENT = 10;
