import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — conferir por que maio aparece vazio no balanço
 * mensal. Agrupa as propostas do ano corrente por mês de criação. Remover
 * depois.
 */
export async function GET() {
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

  return Response.json({ total: data?.length ?? 0, maisAntiga, maisRecente, porMes });
}
