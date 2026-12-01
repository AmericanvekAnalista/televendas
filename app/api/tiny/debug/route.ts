import { createClient } from "@supabase/supabase-js";
import { obterTokenValido, TINY_API_BASE } from "@/lib/tiny-oauth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Diagnóstico temporário — conferir por que maio aparece vazio no balanço
 * mensal. Agrupa as propostas do ano corrente por mês de criação, e com
 * ?mesTiny=AAAA-MM cruza direto com a Tiny (sem depender de login manual)
 * pra ver se o mês existe lá e não foi sincronizado. Remover depois.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mesTiny = url.searchParams.get("mesTiny");

  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("propostas_televendas")
    .select("numero, data_criacao, status")
    .order("data_criacao");
  if (error) return Response.json({ erro: error.message }, { status: 500 });

  const porMes: Record<string, { count: number; exemplos: { numero: number; data_criacao: string }[] }> = {};
  for (const r of data ?? []) {
    const chave = (r.data_criacao as string).slice(0, 7);
    if (!porMes[chave]) porMes[chave] = { count: 0, exemplos: [] };
    porMes[chave].count++;
    if (porMes[chave].exemplos.length < 3) {
      porMes[chave].exemplos.push({ numero: r.numero as number, data_criacao: r.data_criacao as string });
    }
  }

  const maisAntiga = data?.[0]?.data_criacao ?? null;
  const maisRecente = data?.[data.length - 1]?.data_criacao ?? null;

  let naTiny: unknown = null;
  if (mesTiny) {
    const [ano, mes] = mesTiny.split("-").map(Number);
    const dataFim = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
    const token = await obterTokenValido();
    const resp = await fetch(`${TINY_API_BASE}/orcamentos?dataInicio=${mesTiny}-01&dataFim=${dataFim}&limit=100`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    naTiny = resp.ok
      ? await resp.json()
      : { erro: `Tiny respondeu ${resp.status}`, corpo: await resp.text() };
  }

  return Response.json({ total: data?.length ?? 0, maisAntiga, maisRecente, porMes, naTiny });
}
