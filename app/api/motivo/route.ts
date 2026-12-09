import { salvarMotivo } from "@/lib/store";
import { MOTIVO_CATEGORIA_LABEL, type MotivoCategoria } from "@/lib/types";

const CATEGORIAS_VALIDAS = new Set<MotivoCategoria>(Object.keys(MOTIVO_CATEGORIA_LABEL) as MotivoCategoria[]);

export async function POST(request: Request) {
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return Response.json({ erro: "Corpo da requisição não é um JSON válido." }, { status: 400 });
  }

  const { numero, motivoCategoria, motivoDetalhe } = corpo as {
    numero?: unknown;
    motivoCategoria?: unknown;
    motivoDetalhe?: unknown;
  };

  if (typeof numero !== "number") {
    return Response.json({ erro: "Campo 'numero' é obrigatório e deve ser um número." }, { status: 400 });
  }
  if (motivoCategoria !== null && !CATEGORIAS_VALIDAS.has(motivoCategoria as MotivoCategoria)) {
    return Response.json({ erro: "Campo 'motivoCategoria' inválido." }, { status: 400 });
  }
  if (motivoDetalhe !== null && typeof motivoDetalhe !== "string") {
    return Response.json({ erro: "Campo 'motivoDetalhe' deve ser string ou null." }, { status: 400 });
  }

  await salvarMotivo(numero, motivoCategoria as MotivoCategoria | null, motivoDetalhe ?? null);
  return Response.json({ ok: true });
}
