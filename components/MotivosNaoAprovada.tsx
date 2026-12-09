"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useModo } from "@/lib/use-modo";
import { CORES } from "@/lib/theme";
import { MOTIVO_CATEGORIA_LABEL, type MotivoCategoria, type Proposta } from "@/lib/types";
import { formatarMoedaCompacta, formatarNumero } from "@/lib/format";
import { ChartTooltipCard } from "./ChartTooltipCard";

interface MotivosNaoAprovadaProps {
  propostas: Proposta[];
  mesRotulo: string;
}

type EstadoSalvar = "ocioso" | "salvando" | "salvo" | "erro";

const SEM_CATEGORIA = "sem_categoria" as const;
type CategoriaOuSemCategoria = MotivoCategoria | typeof SEM_CATEGORIA;

async function salvar(numero: number, motivoCategoria: MotivoCategoria | null, motivoDetalhe: string | null) {
  const resp = await fetch("/api/motivo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ numero, motivoCategoria, motivoDetalhe }),
  });
  if (!resp.ok) throw new Error("Falha ao salvar");
}

export function MotivosNaoAprovada({ propostas, mesRotulo }: MotivosNaoAprovadaProps) {
  const modo = useModo();
  const cores = CORES[modo];

  const [linhas, setLinhas] = useState(() =>
    propostas.map((p) => ({
      numero: p.numero,
      cliente: p.cliente,
      valor: p.valor,
      motivoCategoria: p.motivoCategoria ?? null,
      motivoDetalhe: p.motivoDetalhe ?? "",
    })),
  );
  const [estados, setEstados] = useState<Record<number, EstadoSalvar>>({});

  const resumo = useMemo(() => {
    const contagem: Record<CategoriaOuSemCategoria, number> = {
      sem_categoria: 0,
      nao_retornou: 0,
      preco: 0,
      declinou: 0,
      outro: 0,
    };
    for (const l of linhas) contagem[l.motivoCategoria ?? SEM_CATEGORIA]++;
    return (Object.keys(contagem) as CategoriaOuSemCategoria[])
      .filter((c) => contagem[c] > 0)
      .map((c) => ({
        categoria: c === SEM_CATEGORIA ? "Ainda sem motivo" : MOTIVO_CATEGORIA_LABEL[c],
        quantidade: contagem[c],
      }))
      .sort((a, b) => b.quantidade - a.quantidade);
  }, [linhas]);

  async function atualizar(numero: number, campo: "motivoCategoria" | "motivoDetalhe", valor: string) {
    setLinhas((atual) => atual.map((l) => (l.numero === numero ? { ...l, [campo]: campo === "motivoCategoria" ? (valor || null) : valor } : l)));
    setEstados((atual) => ({ ...atual, [numero]: "salvando" }));
    const linha = linhas.find((l) => l.numero === numero);
    if (!linha) return;
    const atualizada = { ...linha, [campo]: campo === "motivoCategoria" ? (valor || null) : valor };
    try {
      await salvar(numero, atualizada.motivoCategoria, atualizada.motivoDetalhe || null);
      setEstados((atual) => ({ ...atual, [numero]: "salvo" }));
    } catch {
      setEstados((atual) => ({ ...atual, [numero]: "erro" }));
    }
  }

  if (propostas.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <h3 className="mb-1 text-sm font-medium text-text-secondary">Motivos de não aprovação — {mesRotulo}</h3>
        <p className="text-sm text-text-muted">Nenhuma proposta não aprovada nesse mês.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <h3 className="mb-1 text-sm font-medium text-text-secondary">Motivos de não aprovação — {mesRotulo}</h3>
        <p className="mb-4 text-xs text-text-muted">
          Contato da Ivis com o cliente pra entender por que a proposta não fechou — base pra achar padrão mês a mês
        </p>
        <ResponsiveContainer width="100%" height={Math.max(100, resumo.length * 40)}>
          <BarChart data={resumo} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="categoria"
              width={140}
              tickLine={false}
              axisLine={false}
              tick={{ fill: cores.textSecondary, fontSize: 13 }}
            />
            <Tooltip
              cursor={{ fill: cores.grid, opacity: 0.5 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as { categoria: string; quantidade: number };
                return <ChartTooltipCard titulo={d.categoria} linhas={[{ rotulo: "Propostas", valor: formatarNumero(d.quantidade), cor: cores.brand }]} />;
              }}
            />
            <Bar dataKey="quantidade" radius={[0, 4, 4, 0]} maxBarSize={22} minPointSize={2} fill={cores.brand} isAnimationActive={false}>
              <LabelList dataKey="quantidade" position="right" formatter={(v) => formatarNumero(Number(v))} fill={cores.textPrimary} fontSize={13} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-text-muted">
              <th className="px-4 py-2.5 font-medium sm:px-5">Número</th>
              <th className="px-4 py-2.5 font-medium sm:px-5">Cliente</th>
              <th className="px-4 py-2.5 text-right font-medium sm:px-5">Valor</th>
              <th className="px-4 py-2.5 font-medium sm:px-5">Motivo</th>
              <th className="px-4 py-2.5 font-medium sm:px-5">Detalhe</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.numero} className="border-b border-border last:border-0">
                <td className="px-4 py-2 tabular-nums text-text-secondary sm:px-5">{l.numero}</td>
                <td className="px-4 py-2 text-text-primary sm:px-5">{l.cliente}</td>
                <td className="px-4 py-2 text-right tabular-nums text-text-primary sm:px-5">{formatarMoedaCompacta(l.valor)}</td>
                <td className="px-4 py-2 sm:px-5">
                  <select
                    value={l.motivoCategoria ?? ""}
                    onChange={(e) => atualizar(l.numero, "motivoCategoria", e.target.value)}
                    className="w-full rounded-md border border-border bg-surface px-2 py-1 text-sm text-text-primary cursor-pointer"
                  >
                    <option value="">Sem motivo</option>
                    {(Object.keys(MOTIVO_CATEGORIA_LABEL) as MotivoCategoria[]).map((c) => (
                      <option key={c} value={c}>
                        {MOTIVO_CATEGORIA_LABEL[c]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2 sm:px-5">
                  <div className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      defaultValue={l.motivoDetalhe}
                      onBlur={(e) => atualizar(l.numero, "motivoDetalhe", e.target.value)}
                      placeholder="Detalhe opcional"
                      className="w-full min-w-[220px] resize-y rounded-md border border-border bg-surface px-2 py-1.5 text-sm leading-snug text-text-primary"
                    />
                    {estados[l.numero] === "salvando" ? <span className="shrink-0 pt-1.5 text-xs text-text-muted">salvando…</span> : null}
                    {estados[l.numero] === "salvo" ? <span className="shrink-0 pt-1.5 text-xs text-delta-up">salvo</span> : null}
                    {estados[l.numero] === "erro" ? <span className="shrink-0 pt-1.5 text-xs text-delta-down">erro</span> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
