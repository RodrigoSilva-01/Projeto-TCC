import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import {
    buscarAgendamentosEmpresa,
    buscarDadosPet,
    gerarUrlDocumentoPet,
    avaliarAgendamento,
    buscarFormasPagamento,
    registrarPagamentoSinal,
    registrarPagamentoRestante,
} from "../services/agendamentoService";

const STATUS = {
    aguardando: {
        texto: "Aguardando",
        estilo: "bg-gray-100 text-gray-700",
    },
    aguardando_avaliacao: {
        texto: "Aguardando avaliação",
        estilo: "bg-amber-100 text-amber-800",
    },
    aguardando_sinal: {
        texto: "Aguardando sinal",
        estilo: "bg-orange-100 text-orange-800",
    },
    confirmado: {
        texto: "Confirmado",
        estilo: "bg-blue-100 text-blue-800",
    },
    em_andamento: {
        texto: "Em andamento",
        estilo: "bg-purple-100 text-purple-800",
    },
    concluido: {
        texto: "Concluído",
        estilo: "bg-green-100 text-green-800",
    },
    cancelado: {
        texto: "Cancelado",
        estilo: "bg-red-100 text-red-800",
    },
};

function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function formatarData(data) {
    if (!data) return "Não informada";

    const [ano, mes, dia] = data.split("-");

    return `${dia}/${mes}/${ano}`;
}

function formatarHorario(horario) {
    return horario ? horario.slice(0, 5) : "--:--";
}

function obterStatus(status) {
    return STATUS[status] || {
        texto: status || "Não informado",
        estilo: "bg-gray-100 text-gray-700",
    };
}

function formatarNomeCampo(campo) {
    return campo
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letra) => letra.toUpperCase());
}

function formatarValorCampo(valor) {
    if (valor === null || valor === undefined || valor === "") {
        return "Não informado";
    }

    if (typeof valor === "boolean") {
        return valor ? "Sim" : "Não";
    }

    if (Array.isArray(valor)) {
        return valor.length > 0 ? valor.join(", ") : "Não informado";
    }

    if (typeof valor === "object") {
        return JSON.stringify(valor);
    }

    return String(valor);
}

function renderizarCampos(dados) {
    if (!dados || Object.keys(dados).length === 0) {
        return (
            <p className="text-sm text-gray-500">
                Nenhuma informação cadastrada.
            </p>
        );
    }

    const camposIgnorados = [
        "id",
        "pet_id",
        "created_at",
        "updated_at",
    ];

    const campos = Object.entries(dados).filter(
        ([campo]) =>
            !camposIgnorados.includes(campo) &&
            !campo.toLowerCase().includes("storage_path") &&
            !campo.toLowerCase().includes("bucket")
    );

    if (campos.length === 0) {
        return (
            <p className="text-sm text-gray-500">
                Nenhuma informação disponível.
            </p>
        );
    }

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            {campos.map(([campo, valor]) => (
                <div key={campo}>
                    <p className="text-xs font-medium text-gray-500">
                        {formatarNomeCampo(campo)}
                    </p>

                    <p className="mt-1 break-words text-sm text-gray-800">
                        {formatarValorCampo(valor)}
                    </p>
                </div>
            ))}
        </div>
    );
}

export default function AgendamentosAdmin() {
    const [agendamentos, setAgendamentos] = useState([]);
    const [busca, setBusca] = useState("");
    const [filtroStatus, setFiltroStatus] = useState("todos");

    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");

    const [petSelecionado, setPetSelecionado] = useState(null);
    const [dadosCompletosPet, setDadosCompletosPet] = useState(null);
    const [carregandoDetalhes, setCarregandoDetalhes] = useState(false);
    const [erroDetalhes, setErroDetalhes] = useState("");

    const [empresaId, setEmpresaId] = useState(null);

    const [avaliandoId, setAvaliandoId] = useState(null);
    const [recusaId, setRecusaId] = useState(null);
    const [motivoRecusa, setMotivoRecusa] = useState("");

    const [mensagemAcao, setMensagemAcao] = useState("");
    const [erroAcao, setErroAcao] = useState("");

    // Controle do recebimento do sinal.
    const [agendamentoPagamento, setAgendamentoPagamento] = useState(null);
    const [formasPagamento, setFormasPagamento] = useState([]);
    const [formaPagamentoSelecionada, setFormaPagamentoSelecionada] = useState("");
    const [carregandoFormas, setCarregandoFormas] = useState(false);
    const [registrandoPagamento, setRegistrandoPagamento] = useState(false);
    const [agendamentoSaldo, setAgendamentoSaldo] = useState(null);

    async function carregarAgendamentos() {
        try {
            setCarregando(true);
            setErro("");

            // Identifica o usuário autenticado.
            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser();

            if (authError) {
                throw new Error(authError.message);
            }

            if (!user) {
                throw new Error(
                    "Sua sessão não foi encontrada. Entre novamente."
                );
            }

            // Busca o cadastro do usuário.
            const { data: usuario, error: usuarioError } =
                await supabase
                    .from("usuarios")
                    .select("id")
                    .eq("auth_user_id", user.id)
                    .single();

            if (usuarioError) {
                throw new Error(
                    `Erro ao localizar usuário: ${usuarioError.message}`
                );
            }

            // Busca o vínculo ativo com a empresa.
            const { data: vinculos, error: vinculoError } =
                await supabase
                    .from("empresa_usuarios")
                    .select("empresa_id, perfil, ativo")
                    .eq("usuario_id", usuario.id)
                    .eq("ativo", true);

            if (vinculoError) {
                throw new Error(
                    `Erro ao buscar vínculo: ${vinculoError.message}`
                );
            }

            if (!vinculos || vinculos.length === 0) {
                throw new Error(
                    "Nenhum vínculo ativo com uma empresa foi encontrado."
                );
            }

            if (vinculos.length > 1) {
                throw new Error(
                    "Seu usuário possui mais de um vínculo. É necessário identificar a empresa."
                );
            }

            const vinculo = vinculos[0];

            setEmpresaId(vinculo.empresa_id);

            if (
                vinculo.perfil !== "admin" &&
                vinculo.perfil !== "funcionario"
            ) {
                throw new Error(
                    "Você não possui permissão para acessar os agendamentos administrativos."
                );
            }

            

            // Busca os agendamentos e os dados relacionados.
            const resultado = await buscarAgendamentosEmpresa(
                vinculo.empresa_id
            );
            
            setAgendamentos(resultado);

        } catch (error) {
            console.error(
                "Erro ao carregar agendamentos:",
                error
            );

            setErro(
                error.message ||
                "Não foi possível carregar os agendamentos."
            );
        } finally {
            setCarregando(false);
        }

    }

    async function processarAvaliacao(item, decisao) {
        try {
            setAvaliandoId(item.id);
            setErroAcao("");
            setMensagemAcao("");

            if (decisao === "aprovar") {
                const confirmar = window.confirm(
                    `Deseja aprovar a solicitação de ${item.pet?.nome || "este pet"}?`
                );

                if (!confirmar) {
                    return;
                }
            }

            if (decisao === "recusar" && !motivoRecusa.trim()) {
                setErroAcao("Informe o motivo da recusa.");
                return;
            }

            await avaliarAgendamento({
                agendamentoId: item.id,
                empresaId,
                decisao,
                motivoRecusa:
                    decisao === "recusar" ? motivoRecusa : "",
            });

            setMensagemAcao(
                decisao === "aprovar"
                    ? "Agendamento aprovado com sucesso!"
                    : "Agendamento recusado com sucesso!"
            );

            setRecusaId(null);
            setMotivoRecusa("");

            await carregarAgendamentos();

        } catch (error) {
            console.error("Erro ao avaliar agendamento:", error);
            setErroAcao(error.message || "Não foi possível avaliar o agendamento.");
        } finally {
            setAvaliandoId(null);
        }
    }


    async function abrirModalPagamento(item) {
        try {
            setErroAcao("");
            setMensagemAcao("");
            setAgendamentoPagamento(item);
            setFormaPagamentoSelecionada("");
            setCarregandoFormas(true);

            const formas = await buscarFormasPagamento(empresaId);

            if (formas.length === 0) {
                throw new Error(
                    "Nenhuma forma de pagamento ativa foi cadastrada para esta empresa."
                );
            }

            setFormasPagamento(formas);
        } catch (error) {
            console.error("Erro ao carregar formas de pagamento:", error);
            setErroAcao(error.message);
            setAgendamentoPagamento(null);
        } finally {
            setCarregandoFormas(false);
        }
    }


    async function processarRecebimentoSinal() {
        if (!agendamentoPagamento || !formaPagamentoSelecionada) {
            setErroAcao("Selecione uma forma de pagamento.");
            return;
        }

        try {
            setRegistrandoPagamento(true);
            setErroAcao("");
            setMensagemAcao("");

            await registrarPagamentoSinal({
                agendamentoId: agendamentoPagamento.id,
                empresaId,
                formaPagamentoId: formaPagamentoSelecionada,
            });

            setAgendamentoPagamento(null);
            setFormaPagamentoSelecionada("");

            setMensagemAcao(
                "Sinal recebido e hospedagem confirmada com sucesso!"
            );

            await carregarAgendamentos();
        } catch (error) {
            console.error("Erro ao registrar sinal:", error);
            setErroAcao(error.message || "Não foi possível registrar o pagamento.");
        } finally {
            setRegistrandoPagamento(false);
        }
    }


    async function abrirModalSaldo(item) {
        try {
            setErroAcao("");
            setMensagemAcao("");
            setAgendamentoSaldo(item);
            setFormaPagamentoSelecionada("");
            setCarregandoFormas(true);

            const formas = await buscarFormasPagamento(empresaId);

            if (formas.length === 0) {
                throw new Error(
                    "Nenhuma forma de pagamento ativa foi cadastrada para esta empresa."
                );
            }

            setFormasPagamento(formas);
        } catch (error) {
            console.error("Erro ao carregar formas de pagamento:", error);
            setErroAcao(error.message);
            setAgendamentoSaldo(null);
        } finally {
            setCarregandoFormas(false);
        }
    }


    async function processarRecebimentoSaldo() {
        if (!agendamentoSaldo || !formaPagamentoSelecionada) {
            setErroAcao("Selecione uma forma de pagamento.");
            return;
        }

        try {
            setRegistrandoPagamento(true);
            setErroAcao("");
            setMensagemAcao("");

            await registrarPagamentoRestante({
                agendamentoId: agendamentoSaldo.id,
                empresaId,
                formaPagamentoId: formaPagamentoSelecionada,
            });

            setAgendamentoSaldo(null);
            setFormaPagamentoSelecionada("");

            setMensagemAcao(
                "Saldo da hospedagem recebido com sucesso!"
            );

            await carregarAgendamentos();
        } catch (error) {
            console.error("Erro ao registrar saldo:", error);
            setErroAcao(
                error.message || "Não foi possível registrar o saldo."
            );
        } finally {
            setRegistrandoPagamento(false);
        }
    }


    async function abrirDetalhesPet(agendamento) {
        try {
            setPetSelecionado(agendamento);
            setDadosCompletosPet(null);
            setErroDetalhes("");
            setCarregandoDetalhes(true);

            const dados = await buscarDadosPet(agendamento.pet_id);

            // Gera links temporários para os documentos.
            const documentosComLinks = await Promise.all(
                (dados.documentos_pet || []).map(async (documento) => {
                    try {
                        const url = await gerarUrlDocumentoPet(
                            documento.caminho_arquivo
                        );

                        return {
                            ...documento,
                            url_visualizacao: url,
                            erro_link: "",
                        };
                    } catch (error) {
                        return {
                            ...documento,
                            url_visualizacao: null,
                            erro_link: error.message,
                        };
                    }
                })
            );

            setDadosCompletosPet({
                ...dados,
                documentos_pet: documentosComLinks,
            });

        } catch (error) {
            console.error("Erro ao buscar detalhes do pet:", error);

            setErroDetalhes(
                error.message ||
                "Não foi possível carregar os detalhes do pet."
            );
        } finally {
            setCarregandoDetalhes(false);
        }
    }


    useEffect(() => {
        carregarAgendamentos();
    }, []);

    // Aplica os filtros de pesquisa e status.
    const agendamentosFiltrados = useMemo(() => {
        return agendamentos.filter((item) => {
            const nomePet = item.pet?.nome || "";
            const nomeTutor = item.tutor?.nome || "";
            const nomeServico = item.servico?.nome || "";

            const termo = busca.toLowerCase();

            const correspondeBusca =
                nomePet.toLowerCase().includes(termo) ||
                nomeTutor.toLowerCase().includes(termo) ||
                nomeServico.toLowerCase().includes(termo);

            const correspondeStatus =
                filtroStatus === "todos" ||
                item.status === filtroStatus;

            return correspondeBusca && correspondeStatus;
        });
    }, [agendamentos, busca, filtroStatus]);

    // Calcula os indicadores usando os dados reais.
    const totalAgendamentos = agendamentos.length;

    const pendentes = agendamentos.filter(
        (item) =>
            item.status === "aguardando_avaliacao" ||
            item.status === "aguardando"
    ).length;

    const confirmados = agendamentos.filter(
        (item) => item.status === "confirmado"
    ).length;

    if (carregando) {
        return (
            <main className="flex min-h-[60vh] items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-[#a86ca3]" />

                    <p className="mt-3 text-sm text-gray-500">
                        Carregando agendamentos...
                    </p>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-gray-50 p-6 md:p-10">
            <div className="mx-auto max-w-6xl">

                <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#58ace7] transition hover:text-[#2f86c4]">
                    <ArrowLeft size={17} />
                    Voltar ao início
                </Link>

                {/* Cabeçalho */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    
                    <div>
                        <h1 className="text-3xl font-bold text-[#a86ca3]">
                            Agendamentos
                        </h1>

                        <p className="mt-2 text-[#705570]">
                            Gerencie as solicitações de hospedagem e creche.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={carregarAgendamentos}
                        className="rounded-xl bg-[#a86ca3] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8d4b8d]"
                    >
                        Atualizar lista
                    </button>
                </div>

                {/* Erro */}
                {erro && (
                    <div
                        role="alert"
                        className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                    >
                        {erro}

                        <button
                            type="button"
                            onClick={carregarAgendamentos}
                            className="ml-2 font-bold underline"
                        >
                            Tentar novamente
                        </button>
                    </div>
                )}

                {!erro && (
                    <>
                        {/* Indicadores */}
                        <div className="mt-8 grid gap-4 sm:grid-cols-3">

                            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Total de solicitações
                                </p>

                                <p className="mt-2 text-3xl font-bold text-[#1B3347]">
                                    {totalAgendamentos}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Aguardando avaliação
                                </p>

                                <p className="mt-2 text-3xl font-bold text-amber-600">
                                    {pendentes}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                                <p className="text-sm text-gray-500">
                                    Confirmados
                                </p>

                                <p className="mt-2 text-3xl font-bold text-green-600">
                                    {confirmados}
                                </p>
                            </div>
                        </div>

                        {/* Listagem */}
                        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">

                            <div>
                                <h2 className="text-xl font-bold text-[#a86ca3]">
                                    Solicitações de agendamento
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    Consulte os pedidos realizados pelos tutores.
                                </p>
                            </div>

                            {/* Filtros */}
                            <div className="mt-6 grid gap-3 sm:grid-cols-2">

                                <input
                                    type="text"
                                    value={busca}
                                    onChange={(event) =>
                                        setBusca(event.target.value)
                                    }
                                    placeholder="Pesquisar por pet, tutor ou serviço..."
                                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#a86ca3] focus:ring-4 focus:ring-[#a86ca3]/10"
                                />

                                <select
                                    value={filtroStatus}
                                    onChange={(event) =>
                                        setFiltroStatus(event.target.value)
                                    }
                                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#a86ca3]"
                                >
                                    <option value="todos">
                                        Todos os status
                                    </option>

                                    {Object.entries(STATUS).map(
                                        ([valor, dados]) => (
                                            <option
                                                key={valor}
                                                value={valor}
                                            >
                                                {dados.texto}
                                            </option>
                                        )
                                    )}
                                </select>
                            </div>

                            {/* Resultado */}
                            <div className="mt-6 space-y-4">

                                {mensagemAcao && (
                                    <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                                        {mensagemAcao}
                                    </div>
                                )}

                                {erroAcao && (
                                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                                        {erroAcao}
                                    </div>
                                )}

                                {agendamentosFiltrados.length === 0 && (
                                    <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
                                        <p className="font-semibold text-gray-700">
                                            Nenhum agendamento encontrado.
                                        </p>

                                        <p className="mt-2 text-sm text-gray-500">
                                            Tente alterar os filtros ou aguarde novas solicitações.
                                        </p>
                                    </div>
                                )}

                                {agendamentosFiltrados.map((item) => {
                                    const status = obterStatus(item.status);

                                    return (
                                        
                                        <article
                                            key={item.id}
                                            className="rounded-xl border border-gray-200 p-5 transition hover:border-[#a86ca3]/30"
                                        >
                                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">

                                                <div>
                                                    <h3 className="text-lg font-bold text-[#a86ca3]">
                                                        {item.pet?.nome || "Pet não identificado"}
                                                    </h3>

                                                    <p className="mt-1 text-sm text-gray-500">
                                                        Tutor: {item.tutor?.nome || "Não identificado"}
                                                    </p>

                                                    <p className="mt-1 text-sm text-[#705570]">
                                                        Serviço: {item.servico?.nome || "Não informado"}
                                                    </p>
                                                </div>

                                                <span
                                                    className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${status.estilo}`}
                                                >
                                                    {status.texto}
                                                </span>
                                            </div>

                                            <div className="mt-5 grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">

                                                <div>
                                                    <p className="text-xs text-gray-500">
                                                        Entrada
                                                    </p>

                                                    <p className="mt-1 text-sm font-semibold text-gray-800">
                                                        {formatarData(item.data_inicio)}
                                                    </p>

                                                    <p className="text-xs text-gray-500">
                                                        {formatarHorario(item.horario_inicio)}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-gray-500">
                                                        Saída
                                                    </p>

                                                    <p className="mt-1 text-sm font-semibold text-gray-800">
                                                        {formatarData(item.data_fim)}
                                                    </p>

                                                    <p className="text-xs text-gray-500">
                                                        {formatarHorario(item.horario_fim)}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-gray-500">
                                                        Valor total
                                                    </p>

                                                    <p className="mt-1 text-sm font-semibold text-gray-800">
                                                        {formatarMoeda(item.valor_total)}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-gray-500">
                                                        Sinal
                                                    </p>

                                                    <p className="mt-1 text-sm font-semibold text-gray-800">
                                                        {formatarMoeda(item.valor_sinal)}
                                                    </p>

                                                    {item.servico?.tipo === "hospedagem" && (
                                                        <p className={`mt-1 text-xs font-semibold ${item.pagamento_sinal?.status === "pago"
                                                                ? "text-green-600"
                                                                : item.pagamento_sinal?.status === "pendente"
                                                                    ? "text-orange-600"
                                                                    : "text-gray-500"
                                                            }`}>
                                                            {item.pagamento_sinal?.status === "pago"
                                                                ? "Pago"
                                                                : item.pagamento_sinal?.status === "pendente"
                                                                    ? "Pendente"
                                                                    : "Não registrado"}
                                                        </p>
                                                    )}
                                                </div>

                                                {item.servico?.tipo === "hospedagem" && (
                                                    <div>
                                                        <p className="text-xs text-gray-500">
                                                            Saldo restante
                                                        </p>

                                                        <p className="mt-1 text-sm font-semibold text-gray-800">
                                                            {formatarMoeda(
                                                                Number(item.valor_total) - Number(item.valor_sinal)
                                                            )}
                                                        </p>

                                                        <p
                                                            className={`mt-1 text-xs font-semibold ${item.pagamento_restante?.status === "pago"
                                                                    ? "text-green-600"
                                                                    : item.pagamento_restante?.status === "pendente"
                                                                        ? "text-orange-600"
                                                                        : "text-gray-500"
                                                                }`}
                                                        >
                                                            {item.pagamento_restante?.status === "pago"
                                                                ? "Pago"
                                                                : item.pagamento_restante?.status === "pendente"
                                                                    ? "Pendente"
                                                                    : "Aguardando recebimento"}
                                                        </p>
                                                    </div>
                                                )}

                                            </div>

                                            {item.observacoes && (
                                                <div className="mt-4 rounded-lg bg-gray-50 p-3">
                                                    <p className="text-xs font-semibold text-[#705570]">
                                                        Observações do tutor
                                                    </p>

                                                    <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                                                        {item.observacoes}
                                                    </p>
                                                </div>
                                            )}

                                            


                                            <div className="mt-5 flex flex-col gap-4 border-t border-gray-100 pt-4">

                                                {item.status === "aguardando_avaliacao" && (
                                                    <div className="space-y-3">

                                                        <div className="flex flex-wrap gap-3">

                                                            <button
                                                                type="button"
                                                                disabled={avaliandoId === item.id}
                                                                onClick={() =>
                                                                    processarAvaliacao(item, "aprovar")
                                                                }
                                                                className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                            >
                                                                {avaliandoId === item.id
                                                                    ? "Processando..."
                                                                    : "Aprovar"}
                                                            </button>

                                                            <button
                                                                type="button"
                                                                disabled={avaliandoId === item.id}
                                                                onClick={() => {
                                                                    setRecusaId(
                                                                        recusaId === item.id ? null : item.id
                                                                    );
                                                                    setMotivoRecusa("");
                                                                    setErroAcao("");
                                                                }}
                                                                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                                                            >
                                                                Recusar
                                                            </button>

                                                        </div>

                                                        {recusaId === item.id && (
                                                            <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">

                                                                <label className="block text-sm font-semibold text-gray-700">
                                                                    Motivo da recusa
                                                                </label>

                                                                <textarea
                                                                    value={motivoRecusa}
                                                                    onChange={(event) =>
                                                                        setMotivoRecusa(event.target.value)
                                                                    }
                                                                    placeholder="Explique o motivo da recusa..."
                                                                    rows={3}
                                                                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
                                                                />

                                                                <div className="flex flex-wrap gap-3">

                                                                    <button
                                                                        type="button"
                                                                        disabled={avaliandoId === item.id}
                                                                        onClick={() =>
                                                                            processarAvaliacao(item, "recusar")
                                                                        }
                                                                        className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                                                                    >
                                                                        Confirmar recusa
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setRecusaId(null);
                                                                            setMotivoRecusa("");
                                                                            setErroAcao("");
                                                                        }}
                                                                        className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
                                                                    >
                                                                        Cancelar
                                                                    </button>

                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {item.status === "aguardando_sinal" &&
                                                    item.servico?.tipo === "hospedagem" && (
                                                        <div className="flex flex-wrap gap-3">
                                                            <button
                                                                type="button"
                                                                disabled={registrandoPagamento}
                                                                onClick={() => abrirModalPagamento(item)}
                                                                className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                            >
                                                                Registrar recebimento do sinal
                                                            </button>
                                                        </div>
                                                    )}

                                                {item.status === "confirmado" &&
                                                    item.servico?.tipo === "hospedagem" &&
                                                    item.pagamento_sinal?.status === "pago" &&
                                                    (!item.pagamento_restante ||
                                                        item.pagamento_restante.status === "pendente") && (
                                                        <button
                                                            type="button"
                                                            disabled={registrandoPagamento}
                                                            onClick={() => abrirModalSaldo(item)}
                                                            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            Registrar recebimento do saldo
                                                        </button>
                                                    )}

                                                <div className="flex justify-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => abrirDetalhesPet(item)}
                                                        className="rounded-xl bg-[#a86ca3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8d4b8d]"
                                                    >
                                                        Ver detalhes
                                                    </button>
                                                </div>

                                            </div>

                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    </>
                )}
            </div>


            {/* Modal de recebimento do sinal */}
            {agendamentoPagamento && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
                    onClick={() => {
                        if (!registrandoPagamento) {
                            setAgendamentoPagamento(null);
                        }
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="titulo-modal-pagamento"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h2
                            id="titulo-modal-pagamento"
                            className="text-xl font-bold text-[#a86ca3]"
                        >
                            Receber sinal da hospedagem
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            Pet: {agendamentoPagamento.pet?.nome || "Não identificado"}
                        </p>

                        <div className="mt-5 rounded-xl bg-gray-50 p-4">
                            <p className="text-sm text-gray-500">
                                Valor do sinal
                            </p>

                            <p className="mt-1 text-2xl font-bold text-[#a86ca3]">
                                {formatarMoeda(agendamentoPagamento.valor_sinal)}
                            </p>
                        </div>

                        <div className="mt-5">
                            <label
                                htmlFor="forma-pagamento"
                                className="mb-2 block text-sm font-semibold text-gray-700"
                            >
                                Forma de pagamento
                            </label>

                            {carregandoFormas ? (
                                <p className="text-sm text-gray-500">
                                    Carregando formas de pagamento...
                                </p>
                            ) : (
                                <select
                                    id="forma-pagamento"
                                    value={formaPagamentoSelecionada}
                                    onChange={(event) =>
                                        setFormaPagamentoSelecionada(event.target.value)
                                    }
                                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#a86ca3]"
                                >
                                    <option value="">
                                        Selecione uma forma de pagamento
                                    </option>

                                    {formasPagamento.map((forma) => (
                                        <option key={forma.id} value={forma.id}>
                                            {forma.nome}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {erroAcao && (
                            <div
                                role="alert"
                                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                            >
                                {erroAcao}
                            </div>
                        )}

                        <div className="mt-6 flex flex-wrap justify-end gap-3">
                            <button
                                type="button"
                                disabled={registrandoPagamento}
                                onClick={() => {
                                    setAgendamentoPagamento(null);
                                    setFormaPagamentoSelecionada("");
                                }}
                                className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                Cancelar
                            </button>

                            <button
                                type="button"
                                disabled={
                                    carregandoFormas ||
                                    registrandoPagamento ||
                                    !formaPagamentoSelecionada
                                }
                                onClick={processarRecebimentoSinal}
                                className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {registrandoPagamento
                                    ? "Registrando..."
                                    : "Confirmar recebimento"}
                            </button>
                        </div>
                    </div>
                </div>
            )}


            {agendamentoSaldo && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
                    onClick={() => {
                        if (!registrandoPagamento) {
                            setAgendamentoSaldo(null);
                        }
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="titulo-modal-saldo"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h2
                            id="titulo-modal-saldo"
                            className="text-xl font-bold text-[#a86ca3]"
                        >
                            Receber saldo da hospedagem
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            Pet: {agendamentoSaldo.pet?.nome || "Não identificado"}
                        </p>

                        <div className="mt-5 space-y-3 rounded-xl bg-gray-50 p-4">
                            <div className="flex justify-between gap-3">
                                <span className="text-sm text-gray-500">
                                    Valor total
                                </span>
                                <strong>
                                    {formatarMoeda(agendamentoSaldo.valor_total)}
                                </strong>
                            </div>

                            <div className="flex justify-between gap-3">
                                <span className="text-sm text-gray-500">
                                    Sinal recebido
                                </span>
                                <strong className="text-green-600">
                                    {formatarMoeda(agendamentoSaldo.valor_sinal)}
                                </strong>
                            </div>

                            <div className="border-t border-gray-200 pt-3">
                                <div className="flex justify-between gap-3">
                                    <span className="font-semibold text-[#a86ca3]">
                                        Saldo restante
                                    </span>

                                    <strong className="text-xl text-[#a86ca3]">
                                        {formatarMoeda(
                                            Number(agendamentoSaldo.valor_total) -
                                            Number(agendamentoSaldo.valor_sinal)
                                        )}
                                    </strong>
                                </div>
                            </div>
                        </div>

                        <div className="mt-5">
                            <label
                                htmlFor="forma-pagamento-saldo"
                                className="mb-2 block text-sm font-semibold text-gray-700"
                            >
                                Forma de pagamento
                            </label>

                            {carregandoFormas ? (
                                <p className="text-sm text-gray-500">
                                    Carregando formas de pagamento...
                                </p>
                            ) : (
                                <select
                                    id="forma-pagamento-saldo"
                                    value={formaPagamentoSelecionada}
                                    onChange={(event) =>
                                        setFormaPagamentoSelecionada(event.target.value)
                                    }
                                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#a86ca3]"
                                >
                                    <option value="">
                                        Selecione uma forma de pagamento
                                    </option>

                                    {formasPagamento.map((forma) => (
                                        <option key={forma.id} value={forma.id}>
                                            {forma.nome}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {erroAcao && (
                            <div
                                role="alert"
                                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                            >
                                {erroAcao}
                            </div>
                        )}

                        <div className="mt-6 flex flex-wrap justify-end gap-3">
                            <button
                                type="button"
                                disabled={registrandoPagamento}
                                onClick={() => {
                                    setAgendamentoSaldo(null);
                                    setFormaPagamentoSelecionada("");
                                }}
                                className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                Cancelar
                            </button>

                            <button
                                type="button"
                                disabled={
                                    carregandoFormas ||
                                    registrandoPagamento ||
                                    !formaPagamentoSelecionada
                                }
                                onClick={processarRecebimentoSaldo}
                                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {registrandoPagamento
                                    ? "Registrando..."
                                    : "Confirmar recebimento"}
                            </button>
                        </div>
                    </div>
                </div>
            )}


            {/* Modal de detalhes do pet */}
            {petSelecionado && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setPetSelecionado(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="titulo-modal"
                        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        {/* Cabeçalho do modal */}
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white p-5">
                            <div>
                                <h2
                                    id="titulo-modal"
                                    className="text-xl font-bold text-[#a86ca3]"
                                >
                                    Detalhes do agendamento
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    Informações do pet e da solicitação.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setPetSelecionado(null)}
                                className="rounded-lg px-3 py-2 text-xl text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                                aria-label="Fechar modal"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="space-y-6 p-5 sm:p-7">
                            {carregandoDetalhes && (
                                <div className="py-10 text-center">
                                    <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-[#a86ca3]" />

                                    <p className="mt-3 text-sm text-gray-500">
                                        Carregando informações do pet...
                                    </p>
                                </div>
                            )}

                            {erroDetalhes && (
                                <div
                                    role="alert"
                                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                                >
                                    {erroDetalhes}
                                </div>
                            )}

                            {!carregandoDetalhes && !erroDetalhes && (
                                <>
                                    {/* Dados do agendamento */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Agendamento
                                        </h3>

                                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Serviço
                                                </p>
                                                <p className="mt-1 text-sm font-semibold text-gray-800">
                                                    {petSelecionado.servico?.nome || "Não informado"}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Status
                                                </p>
                                                <p className="mt-1 text-sm font-semibold text-gray-800">
                                                    {obterStatus(petSelecionado.status).texto}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Valor total
                                                </p>
                                                <p className="mt-1 text-sm font-semibold text-gray-800">
                                                    {formatarMoeda(petSelecionado.valor_total)}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Valor do sinal
                                                </p>
                                                <p className="mt-1 text-sm font-semibold text-gray-800">
                                                    {formatarMoeda(petSelecionado.valor_sinal)}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Data de entrada
                                                </p>
                                                <p className="mt-1 text-sm text-gray-800">
                                                    {formatarData(petSelecionado.data_inicio)} às{" "}
                                                    {formatarHorario(petSelecionado.horario_inicio)}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Data de saída
                                                </p>
                                                <p className="mt-1 text-sm text-gray-800">
                                                    {formatarData(petSelecionado.data_fim)} às{" "}
                                                    {formatarHorario(petSelecionado.horario_fim)}
                                                </p>
                                            </div>
                                        </div>

                                        {petSelecionado.observacoes && (
                                            <div className="mt-4 rounded-lg bg-gray-50 p-3">
                                                <p className="text-xs font-semibold text-[#705570]">
                                                    Observações do tutor
                                                </p>
                                                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                                                    {petSelecionado.observacoes}
                                                </p>
                                            </div>
                                        )}
                                    </section>

                                    {/* Dados do tutor */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Dados do tutor
                                        </h3>

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Nome
                                                </p>
                                                <p className="mt-1 text-sm text-gray-800">
                                                    {petSelecionado.tutor?.nome || "Não informado"}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    E-mail
                                                </p>
                                                <p className="mt-1 break-all text-sm text-gray-800">
                                                    {petSelecionado.tutor?.email || "Não informado"}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-xs text-gray-500">
                                                    Telefone
                                                </p>
                                                <p className="mt-1 text-sm text-gray-800">
                                                    {petSelecionado.tutor?.telefone || "Não informado"}
                                                </p>
                                            </div>
                                        </div>
                                    </section>

                                    {/* Dados básicos do pet */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Dados do pet
                                        </h3>

                                        {renderizarCampos(petSelecionado.pet)}
                                    </section>

                                    {/* Ficha de saúde */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Saúde
                                        </h3>

                                        {renderizarCampos(dadosCompletosPet?.saude_pet)}
                                    </section>

                                    {/* Alimentação */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Alimentação
                                        </h3>

                                        {renderizarCampos(dadosCompletosPet?.alimentacao_pet)}
                                    </section>

                                    {/* Comportamento */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Comportamento
                                        </h3>

                                        {renderizarCampos(dadosCompletosPet?.comportamento_pet)}
                                    </section>

                                    {/* Higiene */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Higiene
                                        </h3>

                                        {renderizarCampos(dadosCompletosPet?.higiene_pet)}
                                    </section>

                                    {/* Rotina */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Rotina
                                        </h3>

                                        {renderizarCampos(dadosCompletosPet?.rotina_pet)}
                                    </section>

                                    {/* Emergência */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Emergência
                                        </h3>

                                        {renderizarCampos(dadosCompletosPet?.emergencia_pet)}
                                    </section>

                                    {/* Documentos */}
                                    {/* Documentos */}
                                    <section>
                                        <h3 className="mb-4 border-b border-gray-100 pb-2 font-bold text-[#a86ca3]">
                                            Documentos do pet
                                        </h3>

                                        {dadosCompletosPet?.documentos_pet?.length > 0 ? (
                                            <div className="space-y-3">
                                                {dadosCompletosPet.documentos_pet.map((documento) => {
                                                    const tiposDocumento = {
                                                        carteira_vacinacao: "Carteira de vacinação",
                                                        comprovante_vermifugo: "Comprovante de vermífugo",
                                                        comprovante_antipulgas: "Comprovante de antipulgas",
                                                        outro: "Outro documento",
                                                    };

                                                    return (
                                                        <div
                                                            key={documento.id}
                                                            className="flex flex-col justify-between gap-4 rounded-xl border border-gray-200 p-4 sm:flex-row sm:items-center"
                                                        >
                                                            <div className="flex items-start gap-3">
                                                                <div className="rounded-lg bg-blue-50 p-3">
                                                                    <span className="text-xl">📄</span>
                                                                </div>

                                                                <div>
                                                                    <p className="font-semibold text-gray-800">
                                                                        {tiposDocumento[documento.tipo] ||
                                                                            "Documento"}
                                                                    </p>

                                                                    <p className="mt-1 break-all text-sm text-gray-500">
                                                                        {documento.nome_arquivo ||
                                                                            "Arquivo sem nome"}
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            {documento.url_visualizacao ? (
                                                                <a
                                                                    href={documento.url_visualizacao}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="w-fit rounded-lg bg-[#a86ca3] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#27465F]"
                                                                >
                                                                    Visualizar documento
                                                                </a>
                                                            ) : (
                                                                <p className="text-sm text-red-600">
                                                                    {documento.erro_link ||
                                                                        "Não foi possível acessar o documento."}
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-gray-500">
                                                Nenhum documento cadastrado.
                                            </p>
                                        )}
                                    </section>
                                </>
                            )}
                        </div>

                        {/* Rodapé */}
                        <div className="flex justify-end border-t border-gray-200 bg-gray-50 p-5">
                            <button
                                type="button"
                                onClick={() => setPetSelecionado(null)}
                                className="rounded-xl bg-[#a86ca3] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#27465F]"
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
