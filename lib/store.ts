import { createClient } from "@supabase/supabase-js";
import type { ItemProduto, Proposta, StatusProposta } from "./types";

/**
 * Persistência em uma tabela Supabase dedicada (`propostas_televendas`),
 * independente da tabela `propostas` usada pelo Plano Mestre FULL — mesmo
 * projeto Supabase, tabela própria, sem risco de interferir naquele
 * pipeline. RLS habilitado; a chave usada é a anon key (nunca exposta ao
 * navegador — só lida aqui, no servidor), com políticas restritas a esta
 * tabela específica.
 */
/**
 * O cliente HTTP usa os valores como cabeçalhos, que só aceitam caracteres
 * Latin-1 (código ≤ 255). Se a variável foi colada errado na Vercel (ex: de
 * um campo mascarado, ou incluindo texto ao redor como um marcador de lista),
 * o erro de baixo nível não diz qual variável nem onde — então validamos
 * aqui para apontar exatamente o caractere e a posição culpados.
 */
function validarCabecalho(nome: string, valor: string): void {
  for (let i = 0; i < valor.length; i++) {
    const codigo = valor.charCodeAt(i);
    if (codigo > 255) {
      const antes = valor.slice(Math.max(0, i - 6), i);
      const depois = valor.slice(i + 1, i + 7);
      throw new Error(
        `Variável ${nome} tem um caractere inválido na posição ${i} de ${valor.length} ` +
          `(código ${codigo}, "${valor[i]}"). Contexto: "...${antes}[AQUI]${depois}...". ` +
          `Provavelmente foi colada errado — apague e recadastre essa variável na Vercel.`,
      );
    }
  }
}

function getClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_ANON_KEY não configurados nas variáveis de ambiente.");
  }
  validarCabecalho("SUPABASE_URL", url);
  validarCabecalho("SUPABASE_ANON_KEY", key);
  return createClient(url, key, { auth: { persistSession: false } });
}

interface LinhaTabela {
  numero: number;
  data_criacao: string;
  proximo_contato: string | null;
  cliente: string;
  valor: number | string;
  vendedor: string;
  status: StatusProposta;
  integrada: boolean;
  motivo_categoria: string | null;
  motivo_detalhe: string | null;
}

function paraProposta(linha: LinhaTabela): Proposta {
  return {
    id: `sb-${linha.numero}`,
    numero: linha.numero,
    dataCriacao: linha.data_criacao,
    proximoContato: linha.proximo_contato,
    cliente: linha.cliente,
    valor: Number(linha.valor),
    vendedor: linha.vendedor,
    status: linha.status,
    integrada: linha.integrada,
    motivoCategoria: (linha.motivo_categoria as Proposta["motivoCategoria"]) ?? null,
    motivoDetalhe: linha.motivo_detalhe,
  };
}

/** Grava o motivo de não aprovação — update direcionado, nunca passa
 * pelo upsert do sync (que não inclui essas colunas), então uma
 * sincronização nunca apaga o que foi preenchido manualmente aqui. */
export async function salvarMotivo(
  numero: number,
  motivoCategoria: Proposta["motivoCategoria"],
  motivoDetalhe: string | null,
): Promise<void> {
  const supabase = getClient();
  const { error } = await supabase
    .from("propostas_televendas")
    .update({ motivo_categoria: motivoCategoria, motivo_detalhe: motivoDetalhe })
    .eq("numero", numero);
  if (error) throw new Error(`Falha ao salvar motivo no Supabase: ${error.message}`);
}

export async function lerPropostasSalvas(): Promise<Proposta[]> {
  const supabase = getClient();
  const { data, error } = await supabase.from("propostas_televendas").select("*").order("numero");
  if (error) throw new Error(`Falha ao ler propostas do Supabase: ${error.message}`);
  return (data ?? []).map(paraProposta);
}

/** Item de proposta concluída, com a data da proposta pai já embutida
 * (denormalizada na tabela) — base da Curva ABC. */
export interface ItemVendido {
  numeroProposta: number;
  produtoId: number;
  sku: string | null;
  descricao: string;
  quantidade: number;
  valorTotal: number;
  dataCriacao: string;
}

interface LinhaItem {
  numero_proposta: number;
  produto_id: number;
  sku: string | null;
  descricao: string;
  quantidade: number | string;
  valor_total: number | string;
  data_criacao: string;
}

async function buscarItensPorStatus(status: StatusProposta): Promise<ItemVendido[]> {
  const supabase = getClient();
  const { data, error } = await supabase
    .from("propostas_televendas_itens")
    .select("numero_proposta, produto_id, sku, descricao, quantidade, valor_total, data_criacao")
    .eq("status", status);
  if (error) throw new Error(`Falha ao ler itens de produtos do Supabase: ${error.message}`);
  return (data ?? []).map((linha: LinhaItem) => ({
    numeroProposta: linha.numero_proposta,
    produtoId: linha.produto_id,
    sku: linha.sku,
    descricao: linha.descricao,
    quantidade: Number(linha.quantidade),
    valorTotal: Number(linha.valor_total),
    dataCriacao: linha.data_criacao,
  }));
}

/**
 * Só itens de propostas concluídas — a tabela também guarda itens de
 * propostas não aprovadas (pra achar padrão de produto nas perdas), então
 * o filtro por status aqui não é cosmético: sem ele a Curva ABC contaria
 * produtos de vendas que nunca aconteceram.
 */
export async function lerItensVendidos(): Promise<ItemVendido[]> {
  return buscarItensPorStatus("concluida");
}

/** Itens de propostas não aprovadas — base do painel de produtos recorrentes
 * em propostas perdidas. Só existe a partir de quando a sincronização
 * passou a guardar isso (ver sync/route.ts); meses anteriores a essa data
 * ficam sem dado até um backfill explícito re-processá-los. */
export async function lerItensNaoAprovados(): Promise<ItemVendido[]> {
  return buscarItensPorStatus("nao_aprovada");
}

export interface ResumoMesclagem {
  novasCriadas: number;
  atualizadas: number;
  total: number;
}

/**
 * Nome do cliente já salvo pra cada número, só pros que já têm um nome real
 * (não "não identificado"). Usado pra sincronização não apagar um nome
 * correto quando a busca do contato na Tiny falha dessa vez — ver sync/route.ts.
 */
export async function buscarClientesExistentes(numeros: number[]): Promise<Map<number, string>> {
  const supabase = getClient();
  const resultado = new Map<number, string>();
  const TAMANHO_LOTE = 200;
  for (let i = 0; i < numeros.length; i += TAMANHO_LOTE) {
    const pedaco = numeros.slice(i, i + TAMANHO_LOTE);
    const { data, error } = await supabase.from("propostas_televendas").select("numero, cliente").in("numero", pedaco);
    if (error) throw new Error(`Falha ao buscar clientes existentes: ${error.message}`);
    for (const r of data ?? []) {
      if (r.cliente && r.cliente !== "não identificado") resultado.set(r.numero as number, r.cliente as string);
    }
  }
  return resultado;
}

/** Faz upsert por `numero` — nunca perde propostas de importações anteriores. */
export async function mesclarESalvar(novas: Proposta[]): Promise<ResumoMesclagem> {
  const supabase = getClient();

  // Dedup dentro do próprio lote (Postgres rejeita upsert com a mesma chave
  // de conflito duas vezes numa única instrução) — a última ocorrência vence.
  const porNumero = new Map(novas.map((p) => [p.numero, p]));
  const lista = Array.from(porNumero.values());
  const numeros = lista.map((p) => p.numero);

  // .in() vira uma query string GET — com lote grande (sincronização depois
  // de um período sem rodar, ou backfill), o array inteiro de números pode
  // estourar o limite de tamanho de URL do gateway da Supabase (502 Bad
  // Gateway). Quebra em pedaços pra nunca gerar uma URL grande demais.
  const TAMANHO_LOTE_EXISTENTES = 200;
  const numerosExistentes = new Set<number>();
  for (let i = 0; i < numeros.length; i += TAMANHO_LOTE_EXISTENTES) {
    const pedaco = numeros.slice(i, i + TAMANHO_LOTE_EXISTENTES);
    const { data: existentes, error: erroLeitura } = await supabase
      .from("propostas_televendas")
      .select("numero")
      .in("numero", pedaco);
    if (erroLeitura) throw new Error(`Falha ao verificar propostas existentes: ${erroLeitura.message}`);
    for (const r of existentes ?? []) numerosExistentes.add(r.numero as number);
  }

  // Nunca inclui motivo_categoria/motivo_detalhe aqui — essas colunas só
  // são escritas por salvarMotivo(), pra uma sincronização nunca apagar
  // o que foi preenchido manualmente no painel.
  const linhas = lista.map((p) => ({
    numero: p.numero,
    data_criacao: p.dataCriacao,
    proximo_contato: p.proximoContato,
    cliente: p.cliente,
    valor: p.valor,
    vendedor: p.vendedor,
    status: p.status,
    integrada: p.integrada,
  }));

  const { error: erroUpsert } = await supabase
    .from("propostas_televendas")
    .upsert(linhas.map((l) => ({ ...l, atualizado_em: new Date().toISOString() })), { onConflict: "numero" });
  if (erroUpsert) throw new Error(`Falha ao salvar propostas no Supabase: ${erroUpsert.message}`);

  // Itens/produtos — só vêm da sincronização com a Tiny. Guarda o status
  // junto (denormalizado) pra poder filtrar depois: concluídas pra Curva
  // ABC, não aprovadas pra cruzar com o motivo de perda.
  const linhasItens = lista.flatMap((p) =>
    (p.itens ?? []).map((item: ItemProduto) => ({
      numero_proposta: p.numero,
      data_criacao: p.dataCriacao,
      status: p.status,
      produto_id: item.produtoId,
      sku: item.sku,
      descricao: item.descricao,
      quantidade: item.quantidade,
      valor_unitario: item.valorUnitario,
      valor_total: item.quantidade * item.valorUnitario,
      atualizado_em: new Date().toISOString(),
    })),
  );
  if (linhasItens.length > 0) {
    const { error: erroItens } = await supabase
      .from("propostas_televendas_itens")
      .upsert(linhasItens, { onConflict: "numero_proposta,produto_id" });
    if (erroItens) throw new Error(`Falha ao salvar itens de produtos no Supabase: ${erroItens.message}`);
  }

  const novasCriadas = lista.filter((p) => !numerosExistentes.has(p.numero)).length;
  const atualizadas = lista.length - novasCriadas;

  const { count, error: erroContagem } = await supabase
    .from("propostas_televendas")
    .select("*", { count: "exact", head: true });
  if (erroContagem) throw new Error(`Falha ao contar propostas no Supabase: ${erroContagem.message}`);

  return { novasCriadas, atualizadas, total: count ?? lista.length };
}
