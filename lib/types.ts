export type StatusProposta =
  | "rascunho"
  | "pendente"
  | "aguardando"
  | "aprovada"
  | "concluida"
  | "nao_aprovada"
  | "modelo";

/** Vendedor(a) responsável pela proposta (marcador no Tiny). */
export type Vendedor = string;

/** Item/produto de uma proposta — só disponível via sincronização com a
 * Tiny (a exportação por CSV não tem essa informação). Base da Curva ABC. */
export interface ItemProduto {
  produtoId: number;
  sku: string | null;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
}

export interface Proposta {
  id: string;
  numero: number;
  /** Data de criação/envio da proposta (ISO yyyy-mm-dd). */
  dataCriacao: string;
  /** Data do próximo contato / última movimentação (ISO yyyy-mm-dd). */
  proximoContato: string | null;
  cliente: string;
  valor: number;
  vendedor: Vendedor;
  status: StatusProposta;
  /** Presente quando a proposta já gerou pedido de venda / NF integrados. */
  integrada: boolean;
  itens?: ItemProduto[];
  /** Preenchidos manualmente no nosso painel (a Tiny não expõe isso pela
   * API — só na tela de "ocorrências" dela, que não é um recurso público).
   * Nunca tocados pela sincronização nem pela importação por planilha. */
  motivoCategoria?: MotivoCategoria | null;
  motivoDetalhe?: string | null;
}

/** Categorias fixas pra classificar por que uma proposta não foi
 * aprovada — pensado pra achar padrão (por categoria, depois por
 * produto), não só registrar texto livre solto. */
export type MotivoCategoria = "nao_retornou" | "preco" | "declinou" | "outro";

export const MOTIVO_CATEGORIA_LABEL: Record<MotivoCategoria, string> = {
  nao_retornou: "Cliente não retornou",
  preco: "Preço/valor",
  declinou: "Cliente declinou",
  outro: "Outro",
};

/** Estágios do funil, na ordem em que uma proposta avança. */
export const ESTAGIOS_FUNIL: StatusProposta[] = [
  "rascunho",
  "pendente",
  "aguardando",
  "concluida",
];

export const STATUS_LABEL: Record<StatusProposta, string> = {
  rascunho: "Rascunhos",
  pendente: "Pendentes",
  aguardando: "Aguardando",
  aprovada: "Aprovadas",
  concluida: "Concluídas",
  nao_aprovada: "Não aprovadas",
  modelo: "Modelos",
};

export const STATUS_DESCRICAO: Record<StatusProposta, string> = {
  rascunho: "Proposta enviada ao cliente, aguardando aceite",
  pendente: "Cliente aceitou; aguardando expedição lançar a volumetria",
  aguardando: "Volumetria lançada; aguardando gerar pedido de venda/NF",
  aprovada: "Aprovada manualmente",
  concluida: "Pedido de venda / NF gerados",
  nao_aprovada: "Proposta recusada ou perdida",
  modelo: "Modelo de proposta (não entra nos indicadores)",
};
