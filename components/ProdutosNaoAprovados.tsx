"use client";

import { useModo } from "@/lib/use-modo";
import { CORES } from "@/lib/theme";
import { formatarRotuloFaixa } from "@/lib/metrics";
import type { ClasseABC, ResumoCurvaABC } from "@/lib/curva-abc";
import { formatarMoedaCompacta, formatarNumero, formatarPercentual } from "@/lib/format";
import { StatTile } from "./StatTile";

interface ProdutosNaoAprovadosProps {
  resumo: ResumoCurvaABC;
}

const CLASSES: ClasseABC[] = ["A", "B", "C"];

const DESCRICAO_CLASSE: Record<ClasseABC, string> = {
  A: "até 80% do valor perdido",
  B: "de 80% a 95%",
  C: "últimos 5%",
};

export function ProdutosNaoAprovados({ resumo }: ProdutosNaoAprovadosProps) {
  const modo = useModo();
  const cores = CORES[modo];

  const corPorClasse: Record<ClasseABC, string> = {
    A: cores.ordinal[3],
    B: cores.ordinal[2],
    C: cores.ordinal[1],
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-sm font-medium text-text-secondary">Produtos nas propostas não aprovadas</h3>
        <p className="text-xs text-text-muted">
          Produtos das propostas não aprovadas, ordenados por valor perdido. Acumulado desde o início do ano —{" "}
          {formatarRotuloFaixa(resumo.faixa)} — independente do filtro de período acima.
        </p>
      </div>

      {resumo.produtos.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface p-4 text-sm text-text-muted sm:p-5">
          Nenhum produto registrado em propostas não aprovadas no período. Esse painel só é calculado a partir de
          propostas sincronizadas com a Tiny — meses anteriores à ativação desse acompanhamento podem aparecer
          vazios até um reprocessamento retroativo.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {CLASSES.map((classe) => {
              const c = resumo.porClasse[classe];
              return (
                <StatTile
                  key={classe}
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{ background: corPorClasse[classe] }}
                      />
                      Classe {classe}
                      <span className="font-normal text-text-muted">— {DESCRICAO_CLASSE[classe]}</span>
                    </span>
                  }
                  value={formatarMoedaCompacta(c.valor)}
                  subvalor={`${formatarNumero(c.count)} produto${c.count === 1 ? "" : "s"} · ${formatarPercentual(c.percentual)} do total`}
                />
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-text-muted">
                  <th className="px-4 py-2.5 font-medium sm:px-5">Produto</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:px-5">Valor perdido</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:px-5">% do total</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:px-5">% acumulado</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:px-5">Classe</th>
                </tr>
              </thead>
              <tbody>
                {resumo.produtos.map((p) => (
                  <tr key={p.produtoId} className="border-b border-border last:border-0">
                    <td className="px-4 py-2.5 sm:px-5">
                      <div className="text-text-primary">{p.descricao}</div>
                      {p.sku ? <div className="text-xs text-text-muted">{p.sku}</div> : null}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-text-primary sm:px-5">
                      {formatarMoedaCompacta(p.valor)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-text-secondary sm:px-5">
                      {formatarPercentual(p.percentualIndividual, 1)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-text-secondary sm:px-5">
                      {formatarPercentual(p.percentualAcumulado, 1)}
                    </td>
                    <td className="px-4 py-2.5 text-right sm:px-5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                        <span
                          className="inline-block h-2 w-2 shrink-0 rounded-full"
                          style={{ background: corPorClasse[p.classe] }}
                        />
                        {p.classe}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
