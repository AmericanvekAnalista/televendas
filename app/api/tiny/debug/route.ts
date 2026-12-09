import { obterTokenValido, TINY_API_BASE } from "@/lib/tiny-oauth";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — último teste: "assuntos" do CRM são ligados
 * por contato, não por orçamento. Busca o contato do orçamento 928577938
 * (número 4599) e vê se existe algum assunto de CRM pra esse contato,
 * com suas ações/anotações. Remover depois.
 */
export async function GET() {
  const token = await obterTokenValido();
  const headers = { Authorization: `Bearer ${token}` };

  const detalheResp = await fetch(`${TINY_API_BASE}/orcamentos/928577938`, { headers });
  const detalhe = await detalheResp.json();
  const idContato = detalhe?.contato?.id;

  if (!idContato) return Response.json({ erro: "sem contato no orçamento", detalhe });

  const assuntosResp = await fetch(`${TINY_API_BASE}/crm/assuntos?idContato=${idContato}&limit=10`, { headers });
  const assuntos = assuntosResp.ok ? await assuntosResp.json() : { erro: assuntosResp.status, corpo: await assuntosResp.text() };

  const detalhesAssuntos = [];
  if (assuntosResp.ok) {
    for (const item of assuntos.itens ?? []) {
      const [acoesResp, anotacoesResp] = await Promise.all([
        fetch(`${TINY_API_BASE}/crm/assuntos/${item.id}/acoes`, { headers }),
        fetch(`${TINY_API_BASE}/crm/assuntos/${item.id}/anotacoes`, { headers }),
      ]);
      detalhesAssuntos.push({
        assunto: item,
        acoes: acoesResp.ok ? await acoesResp.json() : { erro: acoesResp.status },
        anotacoes: anotacoesResp.ok ? await anotacoesResp.json() : { erro: anotacoesResp.status },
      });
    }
  }

  return Response.json({ idContato, orcamentoKeys: Object.keys(detalhe), assuntos, detalhesAssuntos });
}
