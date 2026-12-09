import { obterTokenValido } from "@/lib/tiny-oauth";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — decodificar o JWT do access_token (só o
 * payload, nunca o token em si) pra ver exatamente quais escopos/roles
 * estão autorizados agora. Remover depois.
 */
export async function GET() {
  const token = await obterTokenValido();
  const partes = token.split(".");
  if (partes.length !== 3) return Response.json({ erro: "Token não parece ser um JWT." });

  const payload = JSON.parse(Buffer.from(partes[1], "base64url").toString("utf-8"));
  return Response.json({
    scope: payload.scope,
    roles: payload.realm_access?.roles ?? payload.roles ?? null,
    resource_access: payload.resource_access ?? null,
    azp: payload.azp,
    aud: payload.aud,
  });
}
