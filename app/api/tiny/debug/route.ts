import { obterTokenValido, TINY_API_BASE } from "@/lib/tiny-oauth";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — conferir se o campo "observacao" (ou outro)
 * do detalhe do orçamento carrega o texto da ocorrência que a Ivis
 * escreve na Tiny, testando contra propostas reais de novembro marcadas
 * "Não aprovado". Remover depois.
 */
export async function GET() {
  const token = await obterTokenValido();

  const resp = await fetch(
    `${TINY_API_BASE}/orcamentos?situacao=Não%20aprovado&dataInicio=2026-11-01&dataFim=2026-11-30&limit=5`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!resp.ok) return Response.json({ erro: `Tiny respondeu ${resp.status}`, corpo: await resp.text() }, { status: 502 });
  const pagina = (await resp.json()) as { itens: { id: number; numeroProposta: string }[] };

  const detalhes = [];
  for (const item of pagina.itens) {
    const r = await fetch(`${TINY_API_BASE}/orcamentos/${item.id}`, { headers: { Authorization: `Bearer ${token}` } });
    detalhes.push(r.ok ? await r.json() : { erro: r.status });
  }

  return Response.json({ detalhes });
}
