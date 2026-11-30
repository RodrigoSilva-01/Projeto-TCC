
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { buscarHistoricoFinanceiro } from "../services/financeiroService";

const EMPRESA_ID = "8f96d671-068a-4f4a-9e68-46fab2e67a7d";

function formatarDataFiltro(valor) {
    if (!valor) return "";

    // Datas do tipo YYYY-MM-DD devem permanecer no calendário local.
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return valor;
    }

    const data = new Date(valor);

    if (Number.isNaN(data.getTime())) return "";

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function formatarData(valor) {
    if (!valor) return "—";

    const data = formatarDataFiltro(valor);

    if (!data) return "—";

    const [ano, mes, dia] = data.split("-");

    return `${dia}/${mes}/${ano}`;
}

function formatarStatus(status) {
    const nomes = {
        // Faturamento
        realizado: "Realizado",
        previsto: "Previsto",
        em_andamento: "Em andamento",

        // Aguardando
        aguardando: "Aguardando",

        // Cancelamentos
        cancelado: "Cancelado",

        // Recebimentos
        pendente: "Pendente",
        pago: "Pago",

        // Status originais
        confirmado: "Confirmado",
        concluido: "Concluído",
        concluida: "Concluída",
        agendada: "Agendada",
        cancelada: "Cancelada",
        aguardando_avaliacao: "Aguardando avaliação",
        aguardando_sinal: "Aguardando sinal",
    };

    return nomes[status] || status || "Indefinido";
}

function formatarTipo(tipo) {
    const nomes = {
    servico: "Serviço",
    servico_agendado: "Serviço",
    adaptacao: "Adaptação",
    sinal: "Sinal",
    restante: "Restante",
    pagamento_integral: "Pagamento integral",
};

    return nomes[tipo] || tipo || "—";
}

export default function Financeiro() {
    const [faturamentos, setFaturamentos] = useState([]);
    const [recebimentos, setRecebimentos] = useState([]);

    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");

    const [categoria, setCategoria] = useState("faturamentos");

    const [filtroStatus, setFiltroStatus] = useState("todos");
    const [filtroTipo, setFiltroTipo] = useState("todos");

    const [periodo, setPeriodo] = useState("todos");
    const [dataInicial, setDataInicial] = useState("");
    const [dataFinal, setDataFinal] = useState("");

    const [registroSelecionado, setRegistroSelecionado] = useState(null);

    async function carregarFinanceiro() {
        try {
            setCarregando(true);
            setErro("");

            const dados = await buscarHistoricoFinanceiro(EMPRESA_ID);

            setFaturamentos(dados.faturamentos ?? []);
            setRecebimentos(dados.recebimentos ?? []);
        } catch (error) {
            console.error("Erro ao carregar financeiro:", error);

            setErro(
                error.message ||
                "Não foi possível carregar o financeiro."
            );
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregarFinanceiro();
    }, []);

    // =====================================================
    // 1. DATAS E PERÍODO
    // =====================================================

    const hoje = formatarDataFiltro(new Date());

    const inicioMes = formatarDataFiltro(
        new Date(
            new Date().getFullYear(),
            new Date().getMonth(),
            1
        )
    );

    const fimMes = formatarDataFiltro(
        new Date(
            new Date().getFullYear(),
            new Date().getMonth() + 1,
            0
        )
    );

    function estaNoPeriodo(data) {
        const dataReferencia = formatarDataFiltro(data);

        if (!dataReferencia) return false;

        if (periodo === "hoje") {
            return dataReferencia === hoje;
        }

        if (periodo === "mes") {
            return (
                dataReferencia >= inicioMes &&
                dataReferencia <= fimMes
            );
        }

        if (periodo === "personalizado") {
            if (dataInicial && dataReferencia < dataInicial) {
                return false;
            }

            if (dataFinal && dataReferencia > dataFinal) {
                return false;
            }
        }

        return true;
    }

    // =====================================================
    // 2. FATURAMENTOS DO PERÍODO
    // =====================================================

    const faturamentosPeriodo = useMemo(() => {
        return faturamentos.filter((item) =>
            estaNoPeriodo(item.data_referencia)
        );
    }, [
        faturamentos,
        periodo,
        hoje,
        inicioMes,
        dataInicial,
        dataFinal,
    ]);

    // =====================================================
    // 3. RECEBIMENTOS DO PERÍODO
    // =====================================================

    const recebimentosPeriodo = useMemo(() => {
        return recebimentos.filter((item) =>
            estaNoPeriodo(item.pago_em || item.created_at)
        );
    }, [
        recebimentos,
        periodo,
        hoje,
        inicioMes,
        dataInicial,
        dataFinal,
    ]);

    // =====================================================
    // 4. TOTAIS DE FATURAMENTO
    // =====================================================

    const totaisFaturamento = useMemo(() => {
    return faturamentosPeriodo.reduce(
        (resultado, item) => {
            const valor = Number(item.valor) || 0;

            if (item.status === "realizado") {
                resultado.realizado += valor;
            } else if (item.status === "em_andamento") {
                resultado.andamento += valor;
            } else if (item.status === "previsto") {
                resultado.previsto += valor;
            } else if (item.status === "cancelado") {
                resultado.cancelado += valor;
            } else if (item.status === "aguardando") {
                resultado.aguardando += valor;
            }

            return resultado;
        },
        {
            realizado: 0,
            andamento: 0,
            previsto: 0,
            cancelado: 0,
            aguardando: 0,
        }
    );
}, [faturamentosPeriodo]);

    // =====================================================
    // 5. TOTAIS DE RECEBIMENTOS
    // =====================================================

    const totaisRecebimento = useMemo(() => {
        return recebimentosPeriodo.reduce(
            (resultado, item) => {
                const valor = Number(item.valor) || 0;

                if (item.status === "pago") {
                    resultado.recebido += valor;
                } else if (item.status === "pendente") {
                    resultado.pendente += valor;
                } else if (item.status === "cancelado") {
                    resultado.cancelado += valor;
                }

                return resultado;
            },
            {
                recebido: 0,
                pendente: 0,
                cancelado: 0,
            }
        );
    }, [recebimentosPeriodo]);

    // =====================================================
    // 6. HISTÓRICO DA CATEGORIA SELECIONADA
    // =====================================================

    const historicoAtual =
        categoria === "faturamentos"
            ? faturamentosPeriodo
            : recebimentosPeriodo;

    const historicoFiltrado = useMemo(() => {
    return historicoAtual.filter((item) => {
        const correspondeStatus =
            filtroStatus === "todos" ||
            item.status === filtroStatus;

        const tipoItem =
            categoria === "faturamentos"
                ? item.categoria
                : item.tipo;

        const correspondeTipo =
            filtroTipo === "todos" ||
            tipoItem === filtroTipo;

        return correspondeStatus && correspondeTipo;
    });
}, [
    historicoAtual,
    filtroStatus,
    filtroTipo,
    categoria,
]);

    // =====================================================
    // 7. ALTERAR CATEGORIA
    // =====================================================

    function alterarCategoria(novaCategoria) {
        setCategoria(novaCategoria);
        setFiltroStatus("todos");
        setFiltroTipo("todos");
        setRegistroSelecionado(null);
    }

    // =====================================================
    // 8. CORES DOS STATUS
    // =====================================================

    function obterEstiloStatus(status) {
        const estilos = {
            pago: "bg-green-100 text-green-700",
            realizado: "bg-green-100 text-green-700",
            previsto: "bg-blue-100 text-blue-700",
            em_andamento: "bg-indigo-100 text-indigo-700",
            pendente: "bg-amber-100 text-amber-700",
            aguardando: "bg-amber-100 text-amber-700",
            cancelado: "bg-red-100 text-red-700",
        };

        return estilos[status] || "bg-slate-100 text-slate-600";
    }

    return (
        <main className="min-h-screen bg-[#FAF7FA] p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl">

                {/* CABEÇALHO */}

                <header className="mb-8">
                    <Link
                        to="/admin"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[#58ace7] transition hover:text-[#2f86c4]">
                        <ArrowLeft size={17} />
                        Voltar ao início
                    </Link>

                    <h1 className="text-2xl font-bold text-[#705570]">
                        Financeiro
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Acompanhe o faturamento e os recebimentos da CasaPet104.
                    </p>
                </header>

                {erro && (
                    <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {erro}
                    </div>
                )}

                {carregando ? (
                    <div className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
                        Carregando informações financeiras...
                    </div>
                ) : (
                    <>
                        {/* CATEGORIAS */}

                        <div className="mb-6 flex flex-wrap gap-3">
                            <button
                                onClick={() => alterarCategoria("faturamentos")}
                                className={`rounded-lg px-5 py-3 text-sm font-semibold transition ${categoria === "faturamentos"
                                    ? "bg-[#4ca5e6] text-white"
                                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                    }`}
                            >
                                Faturamento
                            </button>

                            <button
                                onClick={() => alterarCategoria("recebimentos")}
                                className={`rounded-lg px-5 py-3 text-sm font-semibold transition ${categoria === "recebimentos"
                                    ? "bg-[#4ca5e6] text-white"
                                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                    }`}
                            >
                                Recebimentos
                            </button>
                        </div>

                        {/* INDICADORES DE FATURAMENTO */}

                        {categoria === "faturamentos" ? (
                            <>
                                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

                                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                        <p className="text-sm text-slate-500">
                                            Faturamento realizado
                                        </p>

                                        <p className="mt-2 text-2xl font-bold text-green-600">
                                            {formatarMoeda(totaisFaturamento.realizado)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                        <p className="text-sm text-slate-500">
                                            Faturamento em andamento
                                        </p>

                                        <p className="mt-2 text-2xl font-bold text-indigo-600">
                                            {formatarMoeda(totaisFaturamento.andamento)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                        <p className="text-sm text-slate-500">
                                            Faturamento previsto
                                        </p>

                                        <p className="mt-2 text-2xl font-bold text-blue-600">
                                            {formatarMoeda(totaisFaturamento.previsto)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                        <p className="text-sm text-slate-500">
                                            Aguardando avaliação ou agendamento
                                        </p>

                                        <p className="mt-2 text-2xl font-bold text-amber-600">
                                            {formatarMoeda(totaisFaturamento.aguardando)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                        <p className="text-sm text-slate-500">
                                            Faturamento cancelado
                                        </p>

                                        <p className="mt-2 text-2xl font-bold text-red-600">
                                            {formatarMoeda(totaisFaturamento.cancelado)}
                                        </p>
                                    </div>

                                </section>
                            </>
                        ) : (

                            /* INDICADORES DE RECEBIMENTO */

                            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

                                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                    <p className="text-sm text-slate-500">
                                        Total recebido
                                    </p>

                                    <p className="mt-2 text-2xl font-bold text-green-600">
                                        {formatarMoeda(totaisRecebimento.recebido)}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                    <p className="text-sm text-slate-500">
                                        Pagamentos pendentes
                                    </p>

                                    <p className="mt-2 text-2xl font-bold text-amber-600">
                                        {formatarMoeda(totaisRecebimento.pendente)}
                                    </p>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                    <p className="text-sm text-slate-500">
                                        Pagamentos cancelados
                                    </p>

                                    <p className="mt-2 text-2xl font-bold text-red-600">
                                        {formatarMoeda(totaisRecebimento.cancelado)}
                                    </p>
                                </div>

                            </section>
                        )}

                        {/* HISTÓRICO */}

                        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                <div>
                                    <h2 className="text-lg font-semibold text-[#705570]">
                                        {categoria === "faturamentos"
                                            ? "Histórico de faturamento"
                                            : "Histórico de recebimentos"}
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        {historicoFiltrado.length} registro(s) encontrado(s).
                                    </p>
                                </div>

                                <button
                                    onClick={carregarFinanceiro}
                                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                    Atualizar
                                </button>
                            </div>

                            {/* FILTRO DE PERÍODO */}

                            <div className="mt-6">
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Período financeiro
                                </label>

                                <select
                                    value={periodo}
                                    onChange={(e) => setPeriodo(e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 sm:max-w-xs"
                                >
                                    <option value="todos">Todos os períodos</option>
                                    <option value="hoje">Hoje</option>
                                    <option value="mes">Este mês</option>
                                    <option value="personalizado">Personalizado</option>
                                </select>
                            </div>

                            {periodo === "personalizado" && (
                                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-700">
                                            Data inicial
                                        </label>

                                        <input
                                            type="date"
                                            value={dataInicial}
                                            max={dataFinal || undefined}
                                            onChange={(e) => setDataInicial(e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-2 block text-sm font-medium text-slate-700">
                                            Data final
                                        </label>

                                        <input
                                            type="date"
                                            value={dataFinal}
                                            min={dataInicial || undefined}
                                            onChange={(e) => setDataFinal(e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* FILTROS DE STATUS E TIPO */}

                            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-700">
                                        Filtrar por status
                                    </label>

                                    <select
                                        value={filtroStatus}
                                        onChange={(e) => setFiltroStatus(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                    >
                                        <option value="todos">Todos os status</option>

                                        {categoria === "faturamentos" ? (
                                            <>
                                                <option value="realizado">Realizado</option>
                                                <option value="em_andamento">Em andamento</option>
                                                <option value="previsto">Previsto</option>
                                                <option value="aguardando">Aguardando</option>
                                                <option value="cancelado">Cancelado</option>
                                            </>
                                        ) : (
                                            <>
                                                <option value="pago">Pago</option>
                                                <option value="pendente">Pendente</option>
                                                <option value="cancelado">Cancelado</option>
                                            </>
                                        )}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-slate-700">
                                        Filtrar por tipo
                                    </label>

                                    <select
                                        value={filtroTipo}
                                        onChange={(e) => setFiltroTipo(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                    >
                                        <option value="todos">Todos os tipos</option>

                                        {categoria === "faturamentos" ? (
                                            <>
                                                <option value="servico">Serviços</option>
                                                <option value="adaptacao">Adaptação</option>
                                            </>
                                        ) : (
                                            <>
                                                <option value="sinal">Sinal</option>
                                                <option value="restante">Restante</option>
                                                <option value="pagamento_integral">Pagamento integral</option>
                                                <option value="adaptacao">Adaptação</option>
                                            </>
                                        )}
                                    </select>
                                </div>

                            </div>

                            {/* TABELA */}

                            <div className="mt-6 overflow-x-auto">

                                {historicoFiltrado.length === 0 ? (
                                    <p className="py-8 text-center text-sm text-slate-500">
                                        Nenhum registro encontrado para os filtros selecionados.
                                    </p>
                                ) : (
                                            <table className="w-full min-w-237.5 text-left text-sm">

                                        <thead>
                                                    <tr className="border-b border-slate-200 bg-[#F5EFF5] text-slate-600">
                                                <th className="px-4 py-3 font-medium">Data</th>
                                                <th className="px-4 py-3 font-medium">Pet</th>
                                                <th className="px-4 py-3 font-medium">Tutor</th>
                                                <th className="px-4 py-3 font-medium">Serviço</th>
                                                <th className="px-4 py-3 font-medium">Tipo</th>
                                                <th className="px-4 py-3 font-medium">Valor</th>
                                                <th className="px-4 py-3 font-medium">Status</th>
                                                <th className="px-4 py-3 font-medium">Detalhes</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {historicoFiltrado.map((item) => {
                                                const data =
                                                    categoria === "faturamentos"
                                                        ? item.data_referencia
                                                        : item.pago_em || item.created_at;

                                                const nomeServico =
                                                    item.servico?.nome ||
                                                    (item.origem === "adaptacao"
                                                        ? "Adaptação"
                                                        : "—");

                                                return (
                                                    <tr
                                                        key={item.id}
                                                        className="border-b border-slate-100 transition hover:bg-[#EFF6FB]"
                                                    >
                                                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                                                            {formatarData(data)}
                                                        </td>

                                                        <td className="px-4 py-4 font-medium text-[#705570]">
                                                            {item.pet?.nome || "Não informado"}
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-600">
                                                            {item.tutor?.nome || "Não informado"}
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-600">
                                                            {nomeServico}
                                                        </td>

                                                        <td className="px-4 py-4 text-slate-600">
                                                            {formatarTipo(item.tipo)}
                                                        </td>

                                                        <td className="whitespace-nowrap px-4 py-4 font-semibold text-[#705570]">
                                                            {item.valor === null
                                                                ? "Não informado"
                                                                : formatarMoeda(item.valor)}
                                                        </td>

                                                        <td className="px-4 py-4">
                                                            <span
                                                                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${obterEstiloStatus(item.status)}`}
                                                            >
                                                                {formatarStatus(item.status)}
                                                            </span>
                                                        </td>

                                                        <td className="px-4 py-4">
                                                            <button
                                                                onClick={() =>
                                                                    setRegistroSelecionado({
                                                                        ...item,
                                                                        categoria,
                                                                    })
                                                                }
                                                                className="rounded-lg border border-blue-200 px-3 py-1.5 font-medium text-blue-700 transition hover:bg-blue-50"
                                                            >
                                                                Ver detalhes
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>

                                    </table>
                                )}
                            </div>

                        </section>
                    </>
                )}

            </div>

            {/* MODAL DE DETALHES */}

            {registroSelecionado && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">

                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-bold text-[#705570]">
                                    {registroSelecionado.categoria === "faturamentos"
                                        ? "Detalhes do faturamento"
                                        : "Detalhes do recebimento"}
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Consulte as informações deste registro financeiro.
                                </p>
                            </div>

                            <button
                                onClick={() => setRegistroSelecionado(null)}
                                className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100"
                                aria-label="Fechar detalhes"
                            >
                                ×
                            </button>
                        </div>

                        <div className="mt-6 rounded-xl bg-slate-50 p-5">
                            <p className="text-sm text-slate-500">
                                {registroSelecionado.categoria === "faturamentos"
                                    ? "Valor faturado"
                                    : "Valor recebido ou registrado"}
                            </p>

                            <p className="mt-1 text-3xl font-bold text-[#705570]">
                                {registroSelecionado.valor === null
                                    ? "Valor não informado"
                                    : formatarMoeda(registroSelecionado.valor)}
                            </p>

                            <span
                                className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${obterEstiloStatus(registroSelecionado.status)}`}
                            >
                                {formatarStatus(registroSelecionado.status)}
                            </span>
                        </div>

                        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">

                            <div>
                                <p className="text-xs text-slate-500">Pet</p>
                                <p className="mt-1 font-medium text-[#705570]">
                                    {registroSelecionado.pet?.nome || "Não informado"}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Tutor</p>
                                <p className="mt-1 font-medium text-[#705570]">
                                    {registroSelecionado.tutor?.nome || "Não informado"}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Serviço</p>
                                <p className="mt-1 font-medium text-[#705570]">
                                    {registroSelecionado.servico?.nome ||
                                        (registroSelecionado.origem === "adaptacao"
                                            ? "Adaptação"
                                            : "Não informado")}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Tipo</p>
                                <p className="mt-1 font-medium text-[#705570]">
                                    {formatarTipo(registroSelecionado.tipo)}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Data de referência</p>
                                <p className="mt-1 font-medium text-[#705570]">
                                    {formatarData(
                                        registroSelecionado.categoria === "faturamentos"
                                        ? registroSelecionado.data_referencia
                                        : registroSelecionado.pago_em || registroSelecionado.created_at
                                    )}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">Origem</p>
                                <p className="mt-1 font-medium text-[#705570]">
                                    {registroSelecionado.origem === "adaptacao"
                                        ? "Adaptação"
                                        : "Agendamento"}
                                </p>
                            </div>

                            {registroSelecionado.categoria === "recebimentos" && (
                                <>
                                    <div>
                                        <p className="text-xs text-slate-500">Forma de pagamento</p>
                                        <p className="mt-1 font-medium text-[#705570]">
                                            {registroSelecionado.forma_pagamento?.nome ||
                                                "Não informada"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Data do pagamento</p>
                                        <p className="mt-1 font-medium text-[#705570]">
                                            {registroSelecionado.pago_em
                                                ? new Date(registroSelecionado.pago_em).toLocaleString("pt-BR")
                                                : "Ainda não pago"}
                                        </p>
                                    </div>
                                </>
                            )}

                        </div>

                        {registroSelecionado.observacoes && (
                            <div className="mt-6">
                                <p className="text-xs text-slate-500">
                                    Observações
                                </p>

                                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                                    {registroSelecionado.observacoes}
                                </p>
                            </div>
                        )}

                        <div className="mt-8 flex justify-end">
                            <button
                                onClick={() => setRegistroSelecionado(null)}
                                className="rounded-lg bg-[#a86ca3] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#8d4b8d]"
                            >
                                Fechar
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </main>
    );
}
