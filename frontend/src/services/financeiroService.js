
import { supabase } from "../lib/supabase";

// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

function verificarErro(erro) {
    if (erro) {
        throw new Error(erro.message || "Erro ao consultar os dados financeiros.");
    }
}

function valoresUnicos(valores) {
    return [...new Set(valores.filter(Boolean))];
}

function criarMapa(lista) {
    return new Map((lista || []).map((item) => [item.id, item]));
}

function classificarAgendamento(status) {
    const classificacao = {
        concluido: "realizado",
        em_andamento: "em_andamento",
        confirmado: "previsto",
        cancelado: "cancelado",
        aguardando_sinal: "aguardando",
        aguardando_avaliacao: "aguardando",
        aguardando: "aguardando",
    };

    return classificacao[status] || "aguardando";
}

function classificarAdaptacao(status) {
    const classificacao = {
        concluida: "realizado",
        agendada: "previsto",
        pendente: "aguardando",
        cancelada: "cancelado",
    };

    return classificacao[status] || "aguardando";
}

// =====================================================
// BUSCAR HISTÓRICO FINANCEIRO DA EMPRESA
// Retorna faturamentos e recebimentos separadamente.
// =====================================================

export async function buscarHistoricoFinanceiro(empresaId) {
    if (!empresaId) {
        throw new Error("A empresa não foi identificada.");
    }

    // 1. Buscar agendamentos da empresa.
    const { data: agendamentos, error: erroAgendamentos } =
        await supabase
            .from("agendamentos")
            .select(`
                id,
                empresa_id,
                usuario_id,
                pet_id,
                servico_id,
                status,
                data_inicio,
                data_fim,
                valor_total,
                valor_sinal,
                created_at
            `)
            .eq("empresa_id", empresaId);

    verificarErro(erroAgendamentos);

    // 2. Buscar adaptações da empresa.
    const { data: adaptacoes, error: erroAdaptacoes } =
        await supabase
            .from("adaptacoes_pets")
            .select(`
                id,
                empresa_id,
                pet_id,
                agendamento_id,
                status,
                valor,
                data_adaptacao,
                realizada_em,
                created_at
            `)
            .eq("empresa_id", empresaId);

    verificarErro(erroAdaptacoes);

    const listaAgendamentos = agendamentos || [];
    const listaAdaptacoes = adaptacoes || [];

    const idsAgendamentos = listaAgendamentos.map((item) => item.id);
    const idsAdaptacoes = listaAdaptacoes.map((item) => item.id);

    // 3. Buscar pagamentos vinculados aos agendamentos.
    let pagamentosAgendamentos = [];

    if (idsAgendamentos.length > 0) {
        const { data, error } = await supabase
            .from("pagamentos")
            .select(`
                id,
                agendamento_id,
                adaptacao_pet_id,
                forma_pagamento_id,
                tipo,
                valor,
                status,
                pago_em,
                observacoes,
                created_at
            `)
            .in("agendamento_id", idsAgendamentos);

        verificarErro(error);
        pagamentosAgendamentos = data || [];
    }

    // 4. Buscar pagamentos vinculados às adaptações.
    let pagamentosAdaptacoes = [];

    if (idsAdaptacoes.length > 0) {
        const { data, error } = await supabase
            .from("pagamentos")
            .select(`
                id,
                agendamento_id,
                adaptacao_pet_id,
                forma_pagamento_id,
                tipo,
                valor,
                status,
                pago_em,
                observacoes,
                created_at
            `)
            .in("adaptacao_pet_id", idsAdaptacoes);

        verificarErro(error);
        pagamentosAdaptacoes = data || [];
    }

    // Evita duplicidade caso algum pagamento apareça nas duas consultas.
    const mapaPagamentos = criarMapa([
        ...pagamentosAgendamentos,
        ...pagamentosAdaptacoes,
    ]);

    const pagamentos = [...mapaPagamentos.values()];

    // 5. Buscar pets relacionados.
    const idsPets = valoresUnicos([
        ...listaAgendamentos.map((item) => item.pet_id),
        ...listaAdaptacoes.map((item) => item.pet_id),
    ]);

    let pets = [];

    if (idsPets.length > 0) {
        const { data, error } = await supabase
            .from("pets")
            .select("id, nome, usuario_id")
            .in("id", idsPets);

        verificarErro(error);
        pets = data || [];
    }

    // 6. Buscar serviços.
    const idsServicos = valoresUnicos(
        listaAgendamentos.map((item) => item.servico_id)
    );

    let servicos = [];

    if (idsServicos.length > 0) {
        const { data, error } = await supabase
            .from("servicos")
            .select("id, nome, tipo, forma_cobranca")
            .in("id", idsServicos);

        verificarErro(error);
        servicos = data || [];
    }

    // 7. Buscar tutores relacionados aos agendamentos e aos pets.
    const idsUsuarios = valoresUnicos([
        ...listaAgendamentos.map((item) => item.usuario_id),
        ...pets.map((item) => item.usuario_id),
    ]);

    let usuarios = [];

    if (idsUsuarios.length > 0) {
        const { data, error } = await supabase
            .from("usuarios")
            .select("id, nome, email, telefone")
            .in("id", idsUsuarios);

        verificarErro(error);
        usuarios = data || [];
    }

    // 8. Buscar formas de pagamento.
    const idsFormas = valoresUnicos(
        pagamentos.map((item) => item.forma_pagamento_id)
    );

    let formasPagamento = [];

    if (idsFormas.length > 0) {
        const { data, error } = await supabase
            .from("formas_pagamento")
            .select("id, nome, tipo")
            .in("id", idsFormas);

        verificarErro(error);
        formasPagamento = data || [];
    }

    // 9. Criar mapas para relacionar os registros.
    const mapaPets = criarMapa(pets);
    const mapaServicos = criarMapa(servicos);
    const mapaUsuarios = criarMapa(usuarios);
    const mapaFormas = criarMapa(formasPagamento);
    const mapaAgendamentos = criarMapa(listaAgendamentos);
    const mapaAdaptacoes = criarMapa(listaAdaptacoes);

    // 10. Agrupar pagamentos por agendamento e adaptação.
    const pagamentosPorAgendamento = new Map();
    const pagamentosPorAdaptacao = new Map();

    pagamentos.forEach((pagamento) => {
        if (pagamento.agendamento_id) {
            const lista =
                pagamentosPorAgendamento.get(pagamento.agendamento_id) || [];

            lista.push(pagamento);
            pagamentosPorAgendamento.set(pagamento.agendamento_id, lista);
        }

        if (pagamento.adaptacao_pet_id) {
            const lista =
                pagamentosPorAdaptacao.get(pagamento.adaptacao_pet_id) || [];

            lista.push(pagamento);
            pagamentosPorAdaptacao.set(pagamento.adaptacao_pet_id, lista);
        }
    });

    // 11. Montar faturamentos dos serviços.
    const faturamentosAgendamentos = listaAgendamentos.map((agendamento) => {
        const pet = mapaPets.get(agendamento.pet_id) || null;

        const tutor = mapaUsuarios.get(
            agendamento.usuario_id || pet?.usuario_id
        ) || null;

        const pagamentosRelacionados =
            pagamentosPorAgendamento.get(agendamento.id) || [];

        return {
            id: `agendamento-${agendamento.id}`,
            origem: "agendamento",
            categoria: "servico",
            tipo: "servico_agendado",
            valor: Number(agendamento.valor_total) || 0,
            status: classificarAgendamento(agendamento.status),
            status_original: agendamento.status,
            data_referencia: agendamento.data_inicio || agendamento.created_at,
            created_at: agendamento.created_at,

            pet,
            tutor,
            servico: mapaServicos.get(agendamento.servico_id) || null,
            agendamento,
            adaptacao: null,

            pagamentos: pagamentosRelacionados,
        };
    });

    // 12. Montar faturamentos das adaptações.
    const faturamentosAdaptacoes = listaAdaptacoes.map((adaptacao) => {
        const pet = mapaPets.get(adaptacao.pet_id) || null;

        const pagamentosRelacionados =
            pagamentosPorAdaptacao.get(adaptacao.id) || [];

        const agendamento = adaptacao.agendamento_id
            ? mapaAgendamentos.get(adaptacao.agendamento_id) || null : null;

        const tutor = mapaUsuarios.get(
            agendamento?.usuario_id || pet?.usuario_id) || null;

        return {
            id: `adaptacao-${adaptacao.id}`,
            origem: "adaptacao",
            categoria: "adaptacao",
            tipo: "adaptacao",
            valor:
                adaptacao.valor === null || adaptacao.valor === undefined ? null : Number(adaptacao.valor),
            status: classificarAdaptacao(adaptacao.status),
            status_original: adaptacao.status,
            data_referencia:
                adaptacao.realizada_em ||
                adaptacao.data_adaptacao ||
                adaptacao.created_at,
            created_at: adaptacao.created_at,

            pet,
            tutor,
            servico: null,
            agendamento,
            adaptacao,

            pagamentos: pagamentosRelacionados,
        };
    });

    const faturamentos = [
        ...faturamentosAgendamentos,
        ...faturamentosAdaptacoes,
    ];

    // 13. Montar recebimentos exclusivamente a partir de pagamentos.
    const recebimentos = pagamentos.map((pagamento) => {
        const agendamento = pagamento.agendamento_id
            ? mapaAgendamentos.get(pagamento.agendamento_id) || null
            : null;

        const adaptacao = pagamento.adaptacao_pet_id
            ? mapaAdaptacoes.get(pagamento.adaptacao_pet_id) || null
            : null;

        const petId = agendamento?.pet_id || adaptacao?.pet_id;
        const pet = mapaPets.get(petId) || null;

        const tutor = mapaUsuarios.get(
            agendamento?.usuario_id || pet?.usuario_id
        ) || null;

        return {
            ...pagamento,
            origem: adaptacao ? "adaptacao" : "agendamento",
            pet,
            tutor,
            servico: agendamento
                ? mapaServicos.get(agendamento.servico_id) || null
                : null,
            forma_pagamento:
                mapaFormas.get(pagamento.forma_pagamento_id) || null,
            agendamento,
            adaptacao,
        };
    });

    // 14. Ordenar os dois históricos por data.
    faturamentos.sort(
        (a, b) =>
            new Date(b.data_referencia || 0) -
            new Date(a.data_referencia || 0)
    );

    recebimentos.sort(
        (a, b) =>
            new Date(b.pago_em || b.created_at || 0) -
            new Date(a.pago_em || a.created_at || 0)
    );

    return {
        faturamentos,
        recebimentos,
    };
}
