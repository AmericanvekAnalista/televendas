import { createClient } from "@supabase/supabase-js";
import { obterTokenValido, TINY_API_BASE } from "@/lib/tiny-oauth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Diagnóstico temporário — conferir, mês a mês, se o banco bate com a
 * Tiny no ano corrente (sem depender de login manual na Tiny). Pra cada
 * mês de jan até o mês informado em `?ateMes=` (padrão: mês atual - 1),
 * busca só o total da Tiny (limit=1, não precisa dos itens) e compara
 * com a contagem salva. Remover depois.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const ano = Number(url.searchParams.get("ano")) || new Date().getUTCFullYear();
  const ateMes = Number(url.searchParams.get("ateMes")) || new Date().getUTCMonth();

  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("propostas_televendas")
    .select("numero, data_criacao")
    .order("data_criacao");
  if (error) return Response.json({ erro: error.message }, { status: 500 });

  const noBancoPorMes = new Map<string, number>();
  for (const r of data ?? []) {
    const chave = (r.data_criacao as string).slice(0, 7);
    noBancoPorMes.set(chave, (noBancoPorMes.get(chave) ?? 0) + 1);
  }

  const token = await obterTokenValido();
  const porMes: { mes: string; noBanco: number; naTiny: number; diferenca: number }[] = [];
  for (let mes = 1; mes <= ateMes; mes++) {
    const chave = `${ano}-${String(mes).padStart(2, "0")}`;
    const dataFim = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
    const resp = await fetch(`${TINY_API_BASE}/orcamentos?dataInicio=${chave}-01&dataFim=${dataFim}&limit=1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      porMes.push({ mes: chave, noBanco: noBancoPorMes.get(chave) ?? 0, naTiny: -1, diferenca: -1 });
      continue;
    }
    const pagina = (await resp.json()) as { paginacao: { total: number } };
    const noBanco = noBancoPorMes.get(chave) ?? 0;
    porMes.push({ mes: chave, noBanco, naTiny: pagina.paginacao.total, diferenca: pagina.paginacao.total - noBanco });
  }

  return Response.json({ totalNoBanco: data?.length ?? 0, porMes });
}
