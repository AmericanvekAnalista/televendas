"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { useModo } from "@/lib/use-modo";
import { CORES } from "@/lib/theme";
import type { PontoBalancoMensal } from "@/lib/metrics";
import { formatarMoedaCompacta, formatarNumero } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltipCard";

interface BalancoMensalProps {
  serie: PontoBalancoMensal[];
  ano: number;
}

export function BalancoMensal({ serie, ano }: BalancoMensalProps) {
  const modo = useModo();
  const cores = CORES[modo];

  return (
    <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      <h3 className="mb-1 text-sm font-medium text-text-secondary">Balanço mensal de propostas — {ano}</h3>
      <p className="mb-4 text-xs text-text-muted">Quantidade de propostas criadas por mês, pra ver se o volume está crescendo</p>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={serie} margin={{ top: 20, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={cores.grid} />
          <XAxis dataKey="rotulo" tickLine={false} axisLine={{ stroke: cores.axis }} tick={{ fill: cores.textMuted, fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            allowDecimals={false}
            tick={{ fill: cores.textMuted, fontSize: 12 }}
            tickFormatter={(v: number) => formatarNumero(v)}
          />
          <Tooltip
            cursor={{ fill: cores.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as PontoBalancoMensal;
              return (
                <ChartTooltipCard
                  titulo={`${d.rotulo}/${ano}`}
                  linhas={[
                    { rotulo: "Propostas", valor: formatarNumero(d.count), cor: cores.categorico[0] },
                    { rotulo: "Valor total", valor: formatarMoedaCompacta(d.valor) },
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey="count"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
            fill={cores.categorico[0]}
          >
            <LabelList
              dataKey="count"
              position="top"
              formatter={(v) => (Number(v) > 0 ? formatarNumero(Number(v)) : "")}
              fill={cores.textSecondary}
              fontSize={11}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
