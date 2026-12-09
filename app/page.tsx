import { PainelDashboard } from "@/components/PainelDashboard";
import {
  compararPeriodo,
  comparativoMesCalendario,
  serieTendencia,
  balancoMensal,
  concluidasPorVendedorNoAno,
  naoAprovadasDoMes,
  rascunhosParados,
} from "@/lib/metrics";
import type { Comparativo } from "@/lib/metrics";
import type { Proposta } from "@/lib/types";
import { curvaABCAnoCorrente } from "@/lib/curva-abc";
import { lerPropostasSalvas, lerItensVendidos, lerItensNaoAprovados } from "@/lib/store";
import { loginConfigurado } from "@/lib/auth";

// Sem isso, o Next serviria a versão pré-renderizada em build (sem os dados
// importados depois) em vez de consultar o Supabase a cada acesso.
export const dynamic = "force-dynamic";

export default async function Page() {
  const [propostas, itensVendidos, itensNaoAprovados] = await Promise.all([
    lerPropostasSalvas(),
    lerItensVendidos(),
    lerItensNaoAprovados(),
  ]);
  const referencia = new Date();
  const semDados = propostas.length === 0;

  const anoCorrente = referencia.getUTCFullYear();
  const mesAtualNumero = referencia.getUTCMonth() + 1;
  const comparativosPorMes: Record<number, Comparativo> = {};
  const naoAprovadasPorMes: Record<number, Proposta[]> = {};
  for (let m = 1; m <= mesAtualNumero; m++) {
    comparativosPorMes[m] = comparativoMesCalendario(propostas, anoCorrente, m, referencia);
    naoAprovadasPorMes[m] = naoAprovadasDoMes(propostas, anoCorrente, m);
  }
  const comparativos = {
    semana: compararPeriodo(propostas, "semana", referencia),
    mes: comparativosPorMes[mesAtualNumero],
  };
  const series = {
    semana: serieTendencia(propostas, "semana", referencia, 8),
    // 9 pra cobrir desde janeiro, agora que o backfill histórico trouxe o ano todo.
    mes: serieTendencia(propostas, "mes", referencia, 9),
  };
  const parados = rascunhosParados(propostas, referencia, 15);
  const curvaABC = curvaABCAnoCorrente(itensVendidos, referencia);
  const produtosNaoAprovados = curvaABCAnoCorrente(itensNaoAprovados, referencia);
  const empresa = process.env.EMPRESA_NOME || null;
  // Mês atual (0-indexado) == quantidade de meses já fechados no ano — cobre
  // jan-nov quando rodado em dezembro, e segue certo nos meses seguintes.
  const dadosBalanco = balancoMensal(propostas, anoCorrente, referencia.getUTCMonth());
  const concluidasPorVendedorAno = concluidasPorVendedorNoAno(propostas, anoCorrente);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <PainelDashboard
        comparativos={comparativos}
        comparativosPorMes={comparativosPorMes}
        naoAprovadasPorMes={naoAprovadasPorMes}
        mesAtualNumero={mesAtualNumero}
        series={series}
        balancoMensal={dadosBalanco}
        anoBalanco={anoCorrente}
        concluidasPorVendedorAno={concluidasPorVendedorAno}
        rascunhosParados={parados}
        curvaABC={curvaABC}
        produtosNaoAprovados={produtosNaoAprovados}
        semDados={semDados}
        empresa={empresa}
        loginConfigurado={loginConfigurado()}
      />
    </main>
  );
}
