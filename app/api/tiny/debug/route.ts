import { obterTokenValido, TINY_API_BASE } from "@/lib/tiny-oauth";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — testar diretamente contra a API real se
 * algum caminho plausível de "ocorrências" responde, usando o orçamento
 * 928577938 (número 4599), que sabemos ter ocorrências visíveis na UI.
 * Remover depois.
 */
export async function GET() {
  const token = await obterTokenValido();
  const id = 928577938;

  const caminhos = [
    `/orcamentos/${id}/ocorrencias`,
    `/orcamentos/${id}/historico`,
    `/orcamentos/${id}/anotacoes`,
    `/orcamentos/${id}/acoes`,
    `/ocorrencias?tipo=orcamento&id=${id}`,
    `/ocorrencias?idOrcamento=${id}`,
    `/orcamentos/ocorrencias/${id}`,
  ];

  const resultados: Record<string, { status: number; corpo: string }> = {};
  for (const caminho of caminhos) {
    const r = await fetch(`${TINY_API_BASE}${caminho}`, { headers: { Authorization: `Bearer ${token}` } });
    resultados[caminho] = { status: r.status, corpo: (await r.text()).slice(0, 500) };
  }

  return Response.json(resultados);
}
