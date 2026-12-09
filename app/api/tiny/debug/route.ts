import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico temporário — forçar um refresh_token (ignorando o cache de
 * expiração normal) pra ver se as roles novas (CRM) já aparecem sem
 * precisar gerar chave nova nem reautorizar. Remover depois.
 */
export async function GET() {
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.from("tiny_oauth_tokens").select("*").eq("id", 1).maybeSingle();
  if (error || !data) return Response.json({ erro: error?.message ?? "sem token salvo" }, { status: 500 });

  const resp = await fetch("https://accounts.tiny.com.br/realms/tiny/protocol/openid-connect/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: data.refresh_token as string,
      client_id: process.env.TINY_CLIENT_ID!,
      client_secret: process.env.TINY_CLIENT_SECRET!,
    }),
  });
  if (!resp.ok) return Response.json({ erro: `Tiny respondeu ${resp.status}`, corpo: await resp.text() }, { status: 502 });

  const token = await resp.json();
  const expiraEm = new Date(Date.now() + token.expires_in * 1000).toISOString();
  await supabase
    .from("tiny_oauth_tokens")
    .upsert({ id: 1, access_token: token.access_token, refresh_token: token.refresh_token, expires_at: expiraEm, atualizado_em: new Date().toISOString() }, { onConflict: "id" });

  const payload = JSON.parse(Buffer.from(token.access_token.split(".")[1], "base64url").toString("utf-8"));
  return Response.json({ roles: payload.realm_access?.roles ?? payload.roles ?? null, resource_access: payload.resource_access ?? null });
}
