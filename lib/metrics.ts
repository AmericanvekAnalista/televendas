import type { Proposta, StatusProposta } from "./types";

export type UnidadePeriodo = "semana" | "mes";

export interface Faixa {
  inicio: Date;
  fim: Date;
}

export interface Contagem {
  count: number;
  valor: number;
}

export interface ResumoPeriodo {
  faixa: Faixa;
  total: Contagem;
  porStatus: Record<StatusProposta, Contagem>;
  emAberto: Contagem;
  concluida: Contagem;
  naoAprovada: Contagem;
  taxaConversao: number | null;
  ticketMedio: number | null;
  porVendedor: Record<string, Contagem>;
}

export interface Delta {
  abs: number;
  pct: number | null;
}

export interface Comparativo {
  unidade: UnidadePeriodo;
  atual: ResumoPeriodo;
  anterior: ResumoPeriodo;
  rotuloAtual: string;
  rotuloAnterior: string;
}

export interface PontoSerie {
  rotulo: string;
  inicio: string;
  concluidaCount: number;
  concluidaValor: number;
  atual: boolean;
}

const STATUS_EM_ABERTO: StatusProposta[] = ["rascunho", "pendente", "aguardando", "aprovada"];

const TODOS_STATUS: StatusProposta[] = [
  "rascunho",
  "pendente",
  "aguardando",
  "aprovada",
  "concluida",
  "nao_aprovada",
  "modelo",
];

function contagemVazia(): Contagem {
  return { count: 0, valor: 0 };
}

function somar(a: Contagem, p: Proposta): Contagem {
  return { count: a.count + 1, valor: a.valor + p.valor };
}

function addDiasUTC(d: Date, dias: number): Date {
  const novo = new Date(d);
  novo.setUTCDate(novo.getUTCDate() + dias);
  return novo;
}

function paraDataUTC(iso: string): Date {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

export function noIntervalo(iso: string, inicio: Date, fim: Date): boolean {
  const d = paraDataUTC(iso);
  return d.getTime() >= inicio.getTime() && d.getTime() <= fim.getTime();
}

/** Segunda-feira da semana que contém `d`. */
export function inicioDaSemana(d: Date): Date {
  const diaSemana = d.getUTCDay(); // 0=domingo..6=sábado
  const deslocamento = diaSemana === 0 ? -6 : 1 - diaSemana;
  return addDiasUTC(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), deslocamento);
}

export function inicioDoMes(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

function ultimoDiaDoMesAnterior(d: Date): number {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)).getUTCDate();
}

/** Datas do período "até hoje" (semana ou mês) e do período equivalente anterior. */
export function faixasComparativas(referencia: Date, unidade: UnidadePeriodo): { atual: Faixa; anterior: Faixa } {
  if (unidade === "semana") {
    const inicioAtual = inicioDaSemana(referencia);
    return {
      atual: { inicio: inicioAtual, fim: referencia },
      anterior: { inicio: addDiasUTC(inicioAtual, -7), fim: addDiasUTC(referencia, -7) },
    };
  }

  const inicioAtual = inicioDoMes(referencia);
  const diaEquivalente = Math.min(referencia.getUTCDate(), ultimoDiaDoMesAnterior(referencia));
  const inicioAnterior = new Date(Date.UTC(referencia.getUTCFullYear(), referencia.getUTCMonth() - 1, 1));
  const fimAnterior = new Date(Date.UTC(referencia.getUTCFullYear(), referencia.getUTCMonth() - 1, diaEquivalente));
  return {
    atual: { inicio: inicioAtual, fim: referencia },
    anterior: { inicio: inicioAnterior, fim: fimAnterior },
  };
}

export function resumoDoPeriodo(propostas: Proposta[], faixa: Faixa): ResumoPeriodo {
  const doPeriodo = propostas.filter((p) => p.status !== "modelo" && noIntervalo(p.dataCriacao, faixa.inicio, faixa.fim));

  const porStatus = Object.fromEntries(TODOS_STATUS.map((s) => [s, contagemVazia()])) as Record<StatusProposta, Contagem>;
  const porVendedor: Record<string, Contagem> = {};
  let total = contagemVazia();

  for (const p of doPeriodo) {
    porStatus[p.status] = somar(porStatus[p.status], p);
    total = somar(total, p);
    if (p.status === "concluida") {
      porVendedor[p.vendedor] = somar(porVendedor[p.vendedor] ?? contagemVazia(), p);
    }
  }

  const emAberto = STATUS_EM_ABERTO.reduce(
    (acc, s) => ({ count: acc.count + porStatus[s].count, valor: acc.valor + porStatus[s].valor }),
    contagemVazia()
  );
  const concluida = porStatus.concluida;
  const naoAprovada = porStatus.nao_aprovada;
  const resolvidas = concluida.count + naoAprovada.count;

  return {
    faixa,
    total,
    porStatus,
    emAberto,
    concluida,
    naoAprovada,
    taxaConversao: resolvidas > 0 ? concluida.count / resolvidas : null,
    ticketMedio: concluida.count > 0 ? concluida.valor / concluida.count : null,
    porVendedor,
  };
}

export function formatarRotuloFaixa(faixa: Faixa): string {
  const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
  return `${fmt(faixa.inicio)}–${fmt(faixa.fim)}`;
}

export function compararPeriodo(
  propostas: Proposta[],
  unidade: UnidadePeriodo,
  referencia: Date
): Comparativo {
  const { atual, anterior } = faixasComparativas(referencia, unidade);
  return {
    unidade,
    atual: resumoDoPeriodo(propostas, atual),
    anterior: resumoDoPeriodo(propostas, anterior),
    rotuloAtual: formatarRotuloFaixa(atual),
    rotuloAnterior: formatarRotuloFaixa(anterior),
  };
}

/**
 * Comparativo de um mês do calendário específico (ex: novembro inteiro),
 * não da janela corrida "do dia 1 até hoje" que `compararPeriodo` usa —
 * essencial pra consultar um mês passado qualquer, não só o atual. Se
 * `mes` for o mês corrente, o período vai só até `referencia` (não inclui
 * dias futuros); qualquer outro mês usa o mês inteiro.
 */
export function comparativoMesCalendario(propostas: Proposta[], ano: number, mes: number, referencia: Date): Comparativo {
  const inicioAtual = new Date(Date.UTC(ano, mes - 1, 1));
  const ultimoDiaDoMes = new Date(Date.UTC(ano, mes, 0));
  const ehMesCorrente = ano === referencia.getUTCFullYear() && mes === referencia.getUTCMonth() + 1;
  const fimAtual = ehMesCorrente && referencia < ultimoDiaDoMes ? referencia : ultimoDiaDoMes;

  const inicioAnterior = new Date(Date.UTC(ano, mes - 2, 1));
  const fimAnterior = new Date(Date.UTC(ano, mes - 1, 0));

  const atual = { inicio: inicioAtual, fim: fimAtual };
  const anterior = { inicio: inicioAnterior, fim: fimAnterior };
  return {
    unidade: "mes",
    atual: resumoDoPeriodo(propostas, atual),
    anterior: resumoDoPeriodo(propostas, anterior),
    rotuloAtual: formatarRotuloFaixa(atual),
    rotuloAnterior: formatarRotuloFaixa(anterior),
  };
}

/** Propostas "não aprovada" de um mês do calendário — base da tela de
 * motivos de não aprovação (preenchida manualmente pela Ivis). */
export function naoAprovadasDoMes(propostas: Proposta[], ano: number, mes: number): Proposta[] {
  const inicio = new Date(Date.UTC(ano, mes - 1, 1));
  const fim = new Date(Date.UTC(ano, mes, 0));
  return propostas.filter((p) => p.status === "nao_aprovada" && noIntervalo(p.dataCriacao, inicio, fim));
}

export function calcularDelta(atual: number, anterior: number): Delta {
  const abs = atual - anterior;
  const pct = anterior !== 0 ? abs / anterior : atual > 0 ? null : 0;
  return { abs, pct };
}

/** Série das últimas N semanas (ou meses) de propostas concluídas, para o gráfico de tendência. */
export function serieTendencia(propostas: Proposta[], unidade: UnidadePeriodo, referencia: Date, pontos = 8): PontoSerie[] {
  const inicioAtual = unidade === "semana" ? inicioDaSemana(referencia) : inicioDoMes(referencia);
  const passo = unidade === "semana" ? 7 : null;

  const serie: PontoSerie[] = [];
  for (let i = pontos - 1; i >= 0; i--) {
    let inicio: Date;
    let fim: Date;
    if (unidade === "semana") {
      inicio = addDiasUTC(inicioAtual, -i * (passo as number));
      fim = i === 0 ? referencia : addDiasUTC(inicio, 6);
    } else {
      inicio = new Date(Date.UTC(inicioAtual.getUTCFullYear(), inicioAtual.getUTCMonth() - i, 1));
      fim = i === 0 ? referencia : new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + 1, 0));
    }

    const concluidas = propostas.filter(
      (p) => p.status === "concluida" && noIntervalo(p.dataCriacao, inicio, fim)
    );

    serie.push({
      rotulo:
        unidade === "semana"
          ? inicio.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" })
          : inicio.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", ""),
      inicio: inicio.toISOString().slice(0, 10),
      concluidaCount: concluidas.length,
      concluidaValor: concluidas.reduce((acc, p) => acc + p.valor, 0),
      atual: i === 0,
    });
  }
  return serie;
}

export interface PontoBalancoMensal {
  rotulo: string;
  mes: number;
  count: number;
  valor: number;
}

/**
 * Volume de propostas por mês do calendário de `ano`, de janeiro até
 * `ateMes` (1-12) — pro balanço de crescimento ano a ano pedido pelo
 * Marcelo via Anna Karolina. Ao contrário de `serieTendencia` (janela
 * corrida a partir de hoje), aqui os meses são fixos no calendário: útil
 * pra "como foi esse ano, mês a mês", não pros últimos N períodos.
 */
export function balancoMensal(propostas: Proposta[], ano: number, ateMes: number): PontoBalancoMensal[] {
  const serie: PontoBalancoMensal[] = [];
  for (let mes = 1; mes <= ateMes; mes++) {
    const inicio = new Date(Date.UTC(ano, mes - 1, 1));
    const fim = new Date(Date.UTC(ano, mes, 0));
    const doMes = propostas.filter((p) => p.status !== "modelo" && noIntervalo(p.dataCriacao, inicio, fim));
    serie.push({
      rotulo: inicio.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", ""),
      mes,
      count: doMes.length,
      valor: doMes.reduce((acc, p) => acc + p.valor, 0),
    });
  }
  return serie;
}

/**
 * Concluídas por vendedor(a) no ano corrente inteiro, independente do
 * toggle semana/mês — aquele painel fica vazio bem no início de um
 * período novo (ex: dia 1 do mês), então esse dá uma visão estável de
 * quem fechou o quê, pro painel de balanço anual.
 */
export function concluidasPorVendedorNoAno(propostas: Proposta[], ano: number): Record<string, Contagem> {
  const inicio = new Date(Date.UTC(ano, 0, 1));
  const fim = new Date(Date.UTC(ano, 11, 31));
  const resultado: Record<string, Contagem> = {};
  for (const p of propostas) {
    if (p.status !== "concluida" || !noIntervalo(p.dataCriacao, inicio, fim)) continue;
    resultado[p.vendedor] = somar(resultado[p.vendedor] ?? contagemVazia(), p);
  }
  return resultado;
}

/** Rascunhos criados há mais de `limiteDias` e ainda sem movimentação — achado recorrente nos prints enviados. */
export function rascunhosParados(propostas: Proposta[], referencia: Date, limiteDias = 15): Contagem {
  return propostas
    .filter((p) => p.status === "rascunho")
    .filter((p) => {
      const dias = Math.round((referencia.getTime() - paraDataUTC(p.dataCriacao).getTime()) / 86_400_000);
      return dias >= limiteDias;
    })
    .reduce(somar, contagemVazia());
}
