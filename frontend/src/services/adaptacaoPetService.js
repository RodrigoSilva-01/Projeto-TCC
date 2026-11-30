
import { supabase } from "../lib/supabase";

// Busca o valor atual da adaptação configurado pela empresa.
async function buscarValorAdaptacaoConfigurado(empresaId) {
    if (!empresaId) {
        throw new Error("A empresa não foi identificada.");
    }

    const { data, error } = await supabase
        .from("configuracoes_empresa")
        .select("valor_adaptacao")
        .eq("empresa_id", empresaId)
        .maybeSingle();

    if (error) {
        throw new Error(
            `Erro ao buscar valor da adaptação: ${error.message}`
        );
    }

    const valor = Number(data?.valor_adaptacao);

    if (!Number.isFinite(valor) || valor <= 0) {
        throw new Error(
            "O valor da adaptação não está configurado corretamente."
        );
    }

    return valor;
}

// 1. SOLICITAR ADAPTAÇÃO

export async function solicitarAdaptacao({
    empresaId,
    petId,
    observacoes = "",
}) {
    if (!empresaId || !petId) {
        throw new Error("Informe a empresa e o pet.");
    }

    const valor = await buscarValorAdaptacaoConfigurado(empresaId);

    const { data, error } = await supabase
        .from("adaptacoes_pets")
        .insert({
            empresa_id: empresaId,
            pet_id: petId,
            status: "pendente",
            valor,
            observacoes,
        })
        .select()
        .single();

    if (error) {
        throw new Error(
            `Erro ao solicitar adaptação: ${error.message}`
        );
    }

    return data;
}


// =====================================================
// 2. BUSCAR ADAPTAÇÕES DO PET
// A RLS controla quais registros o usuário pode consultar.
// =====================================================

export async function buscarAdaptacoesPet(petId) {
    if (!petId) {
        throw new Error("O ID do pet é obrigatório.");
    }

    const { data, error } = await supabase
        .from("adaptacoes_pets")
        .select("*")
        .eq("pet_id", petId)
        .order("created_at", { ascending: false });

    if (error) {
        throw new Error(
            `Erro ao buscar adaptações do pet: ${error.message}`
        );
    }

    return data ?? [];
}

// =====================================================
// 3. BUSCAR ADAPTAÇÕES DA EMPRESA
// Usado na área administrativa.
// =====================================================

export async function buscarAdaptacoesEmpresa(empresaId) {
    if (!empresaId) {
        throw new Error("A empresa não foi identificada.");
    }

    const { data: adaptacoes, error } = await supabase
        .from("adaptacoes_pets")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("created_at", { ascending: false });

    if (error) {
        throw new Error(
            `Erro ao buscar adaptações: ${error.message}`
        );
    }

    if (!adaptacoes?.length) {
        return [];
    }

    const petIds = [
        ...new Set(adaptacoes.map((item) => item.pet_id)),
    ];

    const { data: pets, error: erroPets } = await supabase
        .from("pets")
        .select("id, nome, raca, usuario_id")
        .in("id", petIds);

    if (erroPets) {
        throw new Error(
            `Erro ao buscar pets das adaptações: ${erroPets.message}`
        );
    }

    const usuarioIds = [
        ...new Set((pets ?? []).map((pet) => pet.usuario_id)),
    ];

    let usuarios = [];

    if (usuarioIds.length > 0) {
        const { data, error: erroUsuarios } = await supabase
            .from("usuarios")
            .select("id, nome, email, telefone")
            .in("id", usuarioIds);

        if (erroUsuarios) {
            throw new Error(
                `Erro ao buscar tutores: ${erroUsuarios.message}`
            );
        }

        usuarios = data ?? [];
    }

    const mapaPets = new Map(
        (pets ?? []).map((pet) => [pet.id, pet])
    );

    const mapaUsuarios = new Map(
        usuarios.map((usuario) => [usuario.id, usuario])
    );

    return adaptacoes.map((adaptacao) => {
        const pet = mapaPets.get(adaptacao.pet_id) ?? null;

        return {
            ...adaptacao,
            pet: pet
                ? {
                    ...pet,
                    tutor:
                        mapaUsuarios.get(pet.usuario_id) ?? null,
                }
                : null,
        };
    });
}


// =====================================================
// 3.1. BUSCAR PRIMEIRAS HOSPEDAGENS QUE PRECISAM DE ADAPTAÇÃO
// Identifica pets que ainda não possuem uma adaptação
// pendente, agendada ou concluída e paga.
// =====================================================



export async function buscarHospedagensPrecisamAdaptacao(empresaId) {
    if (!empresaId) {
        throw new Error("A empresa não foi identificada.");
    }

    // Busca os serviços do tipo hospedagem.
    const {
        data: servicosHospedagem,
        error: erroBuscaServicosHospedagem,
    } = await supabase
        .from("servicos")
        .select("id")
        .eq("empresa_id", empresaId)
        .eq("tipo", "hospedagem");

    if (erroBuscaServicosHospedagem) {
        throw new Error(
            `Erro ao buscar serviços de hospedagem: ${erroBuscaServicosHospedagem.message}`
        );
    }

    const servicoIdsHospedagem = (servicosHospedagem ?? []).map(
        (servico) => servico.id
    );

    if (servicoIdsHospedagem.length === 0) {
        return [];
    }

    // Busca todos os agendamentos de hospedagem não cancelados.
    const { data, error } = await supabase
        .from("agendamentos")
        .select(`
            id,
            empresa_id,
            pet_id,
            servico_id,
            status,
            primeira_hospedagem,
            data_inicio,
            horario_inicio,
            created_at
        `)
        .eq("empresa_id", empresaId)
        .in("servico_id", servicoIdsHospedagem)
        .neq("status", "cancelado")
        .order("created_at", { ascending: true });

    if (error) {
        throw new Error(
            `Erro ao buscar hospedagens: ${error.message}`
        );
    }

    const todosAgendamentos = data ?? [];

    if (todosAgendamentos.length === 0) {
        return [];
    }

    // Identifica pets que já concluíram alguma hospedagem.
    const petsComHospedagemConcluida = new Set(
        todosAgendamentos
            .filter((item) => item.status === "concluido")
            .map((item) => item.pet_id)
    );

    // Mantém somente pets que ainda não concluíram hospedagem.
    const hospedagensSemConclusao = todosAgendamentos.filter(
        (item) =>
            item.status !== "concluido" &&
            !petsComHospedagemConcluida.has(item.pet_id)
    );

    // Mantém somente um agendamento por pet.
    const agendamentos = [
        ...new Map(
            hospedagensSemConclusao.map((item) => [
                item.pet_id,
                item,
            ])
        ).values(),
    ];

    if (agendamentos.length === 0) {
        return [];
    };

    const petIds = [...new Set(agendamentos.map((item) => item.pet_id))];

    // Busca adaptações já cadastradas para esses pets.
    const { data: adaptacoes, error: erroAdaptacoes } = await supabase
        .from("adaptacoes_pets")
        .select("id, pet_id, status")
        .eq("empresa_id", empresaId)
        .in("pet_id", petIds);

    if (erroAdaptacoes) {
        throw new Error(
            `Erro ao verificar adaptações existentes: ${erroAdaptacoes.message}`
        );
    }

    const adaptacoesExistentes = adaptacoes ?? [];

    const adaptacaoIds = adaptacoesExistentes.map((item) => item.id);

    let pagamentos = [];

    if (adaptacaoIds.length > 0) {
        const { data, error: erroPagamentos } = await supabase
            .from("pagamentos")
            .select("adaptacao_pet_id, status, tipo")
            .in("adaptacao_pet_id", adaptacaoIds)
            .eq("tipo", "adaptacao")
            .eq("status", "pago");

        if (erroPagamentos) {
            throw new Error(
                `Erro ao verificar pagamentos das adaptações: ${erroPagamentos.message}`
            );
        }

        pagamentos = data ?? [];
    }

    // Identifica pets que já possuem adaptação em andamento
    // ou adaptação concluída e paga.
    const petsComAdaptacaoResolvida = new Set();

    adaptacoesExistentes.forEach((adaptacao) => {
        const possuiPagamento = pagamentos.some(
            (pagamento) =>
                pagamento.adaptacao_pet_id === adaptacao.id
        );

        if (
            adaptacao.status === "pendente" ||
            adaptacao.status === "agendada" ||
            (adaptacao.status === "concluida" && possuiPagamento)
        ) {
            petsComAdaptacaoResolvida.add(adaptacao.pet_id);
        }
    });

    // Mantém somente hospedagens cujos pets precisam de adaptação.
    const hospedagensPendentes = agendamentos.filter(
        (agendamento) =>
            !petsComAdaptacaoResolvida.has(agendamento.pet_id)
    );

    if (!hospedagensPendentes.length) {
        return [];
    }

    const petsPendentesIds = [
        ...new Set(hospedagensPendentes.map((item) => item.pet_id)),
    ];

    const servicoIds = [
        ...new Set(hospedagensPendentes.map((item) => item.servico_id)),
    ];

    // Busca informações dos pets.
    const { data: pets, error: erroPets } = await supabase
        .from("pets")
        .select("id, nome, raca, usuario_id")
        .in("id", petsPendentesIds);

    if (erroPets) {
        throw new Error(
            `Erro ao buscar pets: ${erroPets.message}`
        );
    }

    // Busca tutores.
    const usuarioIds = [
        ...new Set((pets ?? []).map((pet) => pet.usuario_id)),
    ];

    let usuarios = [];

    if (usuarioIds.length > 0) {
        const { data, error: erroUsuarios } = await supabase
            .from("usuarios")
            .select("id, nome, email, telefone")
            .in("id", usuarioIds);

        if (erroUsuarios) {
            throw new Error(
                `Erro ao buscar tutores: ${erroUsuarios.message}`
            );
        }

        usuarios = data ?? [];
    }

    // Busca os serviços.
    const { data: servicos, error: erroServicos } = await supabase
        .from("servicos")
        .select("id, nome")
        .in("id", servicoIds);

    if (erroServicos) {
        throw new Error(
            `Erro ao buscar serviços: ${erroServicos.message}`
        );
    }

    const mapaPets = new Map(
        (pets ?? []).map((pet) => [pet.id, pet])
    );

    const mapaUsuarios = new Map(
        usuarios.map((usuario) => [usuario.id, usuario])
    );

    const mapaServicos = new Map(
        (servicos ?? []).map((servico) => [servico.id, servico])
    );

    return hospedagensPendentes.map((agendamento) => {
        const pet = mapaPets.get(agendamento.pet_id) ?? null;

        return {
            ...agendamento,
            pet: pet
                ? {
                    ...pet,
                    tutor: mapaUsuarios.get(pet.usuario_id) ?? null,
                }
                : null,
            servico: mapaServicos.get(agendamento.servico_id) ?? null,
        };
    });
}


export async function criarAdaptacaoPorAgendamento({
    empresaId,
    petId,
    agendamentoId,
}) {
    if (!empresaId || !petId || !agendamentoId) {
        throw new Error("Dados da hospedagem incompletos.");
    }

    // Verifica se já existe adaptação vinculada a esse agendamento.
    const { data: existente, error: erroBusca } = await supabase
        .from("adaptacoes_pets")
        .select("id, status")
        .eq("empresa_id", empresaId)
        .eq("agendamento_id", agendamentoId)
        .maybeSingle();

    if (erroBusca) {
        throw new Error(
            `Erro ao verificar adaptação existente: ${erroBusca.message}`
        );
    }

    const valor = await buscarValorAdaptacaoConfigurado(empresaId);

    // Se já existe, não cria outro registro.
    if (existente) {
        if (existente.status !== "cancelada") {
            return existente;
        }

        // Se estava cancelada, reabre o mesmo registro como pendente.
        const { data, error } = await supabase
            .from("adaptacoes_pets")
            .update({
                status: "pendente",
                valor,
                data_adaptacao: null,
                horario_inicio: null,
                horario_fim: null,
                realizada_em: null,
                registrada_por: null,
            })
            .eq("id", existente.id)
            .eq("empresa_id", empresaId)
            .select()
            .single();

        if (error) {
            throw new Error(
                `Erro ao reabrir adaptação: ${error.message}`
            );
        }

        return data;
    }

    // Cria a adaptação vinculada à primeira hospedagem.
    const { data, error } = await supabase
        .from("adaptacoes_pets")
        .insert({
            empresa_id: empresaId,
            pet_id: petId,
            agendamento_id: agendamentoId,
            status: "pendente",
            valor,
        })
        .select()
        .single();

    if (error) {
        throw new Error(
            `Erro ao cadastrar adaptação: ${error.message}`
        );
    }

    return data;
}



// =====================================================
// 4. AGENDAR OU REAGENDAR ADAPTAÇÃO
// Somente a equipe pode realizar esta operação,
// conforme a política RLS.
// =====================================================

export async function agendarAdaptacao({
    adaptacaoId,
    empresaId,
    dataAdaptacao,
    horarioInicio,
    horarioFim,
    observacoes,
}) {
    if (
        !adaptacaoId ||
        !empresaId ||
        !dataAdaptacao ||
        !horarioInicio ||
        !horarioFim
    ) {
        throw new Error(
            "Informe a adaptação, a empresa, a data e os horários."
        );
    }

    if (horarioInicio >= horarioFim) {
        throw new Error(
            "O horário inicial deve ser anterior ao horário final."
        );
    }

    const dados = {
        status: "agendada",
        data_adaptacao: dataAdaptacao,
        horario_inicio: horarioInicio,
        horario_fim: horarioFim,
    };

    if (observacoes !== undefined) {
        dados.observacoes = observacoes.trim() || null;
    }

    const { data, error } = await supabase
        .from("adaptacoes_pets")
        .update(dados)
        .eq("id", adaptacaoId)
        .eq("empresa_id", empresaId)
        .in("status", ["pendente", "agendada"])
        .select()
        .maybeSingle();

    if (error) {
        throw new Error(
            `Erro ao agendar adaptação: ${error.message}`
        );
    }

    if (!data) {
        throw new Error(
            "Adaptação não encontrada ou não pode ser agendada."
        );
    }

    return data;
}

// =====================================================
// 5. REGISTRAR PAGAMENTO PRESENCIAL
// O valor é calculado no banco com base na configuração
// da empresa. Não enviamos o valor pelo React.
// =====================================================

export async function registrarPagamentoAdaptacao({
    adaptacaoId,
    formaPagamentoId = null,
    observacoes = "",
}) {
    if (!adaptacaoId) {
        throw new Error("Informe a adaptação.");
    }

    const { data, error } = await supabase.rpc(
        "registrar_pagamento_adaptacao",
        {
            p_adaptacao_id: adaptacaoId,
            p_forma_pagamento_id: formaPagamentoId,
            p_observacoes: observacoes.trim() || null,
        }
    );

    if (error) {
        throw new Error(
            `Erro ao registrar pagamento da adaptação: ${error.message}`
        );
    }

    // A função SQL retorna o ID do pagamento criado.
    return data;
}

// =====================================================
// 6. CONCLUIR ADAPTAÇÃO
// Exige pagamento confirmado e equipe autorizada.
// A política RLS também valida esses requisitos.
// =====================================================

export async function concluirAdaptacao({
    adaptacaoId,
    empresaId,
}) {
    if (!adaptacaoId || !empresaId) {
        throw new Error(
            "Informe a adaptação e a empresa."
        );
    }

    // Identifica a conta autenticada.
    const { data: sessao, error: erroSessao } =
        await supabase.auth.getUser();

    if (erroSessao || !sessao?.user) {
        throw new Error(
            "É necessário estar autenticado para concluir a adaptação."
        );
    }

    // Localiza o ID do usuário na tabela pública usuarios.
    const { data: usuario, error: erroUsuario } = await supabase
        .from("usuarios")
        .select("id")
        .eq("auth_user_id", sessao.user.id)
        .maybeSingle();

    if (erroUsuario) {
        throw new Error(
            `Erro ao identificar o usuário: ${erroUsuario.message}`
        );
    }

    if (!usuario) {
        throw new Error(
            "O perfil do usuário não foi encontrado."
        );
    }

    const { data, error } = await supabase
        .from("adaptacoes_pets")
        .update({
            status: "concluida",
            realizada_em: new Date().toISOString(),
            registrada_por: usuario.id,
        })
        .eq("id", adaptacaoId)
        .eq("empresa_id", empresaId)
        .eq("status", "agendada")
        .select()
        .maybeSingle();

    if (error) {
        throw new Error(
            `Não foi possível concluir a adaptação: ${error.message}`
        );
    }

    if (!data) {
        throw new Error(
            "Adaptação não encontrada ou não está agendada."
        );
    }

    return data;
}

// =====================================================
// 7. CANCELAR ADAPTAÇÃO
// Operação destinada à equipe.
// =====================================================

export async function cancelarAdaptacao({
    adaptacaoId,
    empresaId,
}) {
    if (!adaptacaoId || !empresaId) {
        throw new Error(
            "Informe a adaptação e a empresa."
        );
    }

    const { data, error } = await supabase
        .from("adaptacoes_pets")
        .update({
            status: "cancelada",
        })
        .eq("id", adaptacaoId)
        .eq("empresa_id", empresaId)
        .in("status", ["pendente", "agendada"])
        .select()
        .maybeSingle();

    if (error) {
        throw new Error(
            `Erro ao cancelar adaptação: ${error.message}`
        );
    }

    if (!data) {
        throw new Error(
            "Adaptação não encontrada ou não pode ser cancelada."
        );
    }

    return data;
}
