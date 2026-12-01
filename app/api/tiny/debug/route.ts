import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — conferir o total de propostas concluídas de
 * novembro/2026, pra comparar com o relatório de Notas Fiscais que o
 * usuário recebeu (métrica e data-base diferentes: NF por emissão,
 * líquida de devolução; propostas por criação, sem devolução). Remover
 * depois.
 */
export async function GET() {
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("propostas_televendas")
    .select("numero, data_criacao, cliente, valor, vendedor")
    .eq("status", "concluida")
    .gte("data_criacao", "2026-11-01")
    .lte("data_criacao", "2026-11-30")
    .order("numero");
  if (error) return Response.json({ erro: error.message }, { status: 500 });

  const total = (data ?? []).reduce((acc, r) => acc + Number(r.valor), 0);
  const porVendedor: Record<string, { count: number; valor: number }> = {};
  for (const r of data ?? []) {
    const v = r.vendedor as string;
    if (!porVendedor[v]) porVendedor[v] = { count: 0, valor: 0 };
    porVendedor[v].count++;
    porVendedor[v].valor += Number(r.valor);
  }

  return Response.json({ count: data?.length ?? 0, total, porVendedor, propostas: data });
}
