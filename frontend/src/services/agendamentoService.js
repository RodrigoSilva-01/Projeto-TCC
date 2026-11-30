import { supabase } from "../lib/supabase";

export async function buscarServicos(empresaId) {
    const { data, error } = await supabase
        .from("servicos")
        .select("id, nome, tipo, descricao, preco, forma_cobranca")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("nome");

    if (error) {
        throw new Error(`Erro ao buscar serviços: ${error.message}`);
    }

    return data ?? [];
}

export async function buscarPets(usuarioId) {
    const { data, error } = await supabase
        .from("pets")
        .select("id, nome, raca, idade, sexo, castrado")
        .eq("usuario_id", usuarioId)
        .order("nome");

    if (error) {
        throw new Error(`Erro ao buscar pets: ${error.message}`);
    }

    return data ?? [];
}

export async function buscarDadosPet(petId) {
    const tabelas = [
        "saude_pet",
        "alimentacao_pet",
        "comportamento_pet",
        "higiene_pet",
        "rotina_pet",
        "emergencia_pet",
    ];

    const resultados = await Promise.all(
        tabelas.map(async (tabela) => {
            const { data, error } = await supabase
                .from(tabela)
                .select("*")
                .eq("pet_id", petId)
                .maybeSingle();

            if (error) {
                throw new Error(
                    `Erro ao buscar dados de ${tabela}: ${error.message}`
                );
            }

            return [tabela, data ?? {}];
        })
    );

    const dadosPet = Object.fromEntries(resultados);

    // Busca os documentos já cadastrados para o pet.
    const { data: documentos, error } = await supabase
        .from("documentos_pet")
        .select("*")
        .eq("pet_id", petId);

    if (error) {
        throw new Error(
            `Erro ao buscar documentos do pet: ${error.message}`
        );
    }

    dadosPet.documentos_pet = documentos ?? [];

    return dadosPet;
}

// ==========================================
// 4. SALVAR OU ATUALIZAR OS DADOS DO PET
// ==========================================
export async function salvarDadosPet(petId, dados) {
    const tabelas = [
        "saude_pet",
        "alimentacao_pet",
        "comportamento_pet",
        "higiene_pet",
        "rotina_pet",
        "emergencia_pet",
    ];

    for (const tabela of tabelas) {
        const dadosTabela = dados[tabela];

        // Não cria registros vazios para etapas não preenchidas.
        if (
            !dadosTabela ||
            Object.keys(dadosTabela).length === 0
        ) {
            continue;
        }

        const { error } = await supabase
            .from(tabela)
            .upsert(
                {
                    ...dadosTabela,
                    pet_id: petId,
                },
                {
                    onConflict: "pet_id",
                }
            );

        if (error) {
            throw new Error(
                `Erro ao salvar ${tabela}: ${error.message}`
            );
        }
    }
}

// 5. CRIAR SOLICITAÇÃO DE AGENDAMENTO
export async function criarAgendamento(dados) {
    const { data, error } = await supabase
        .from("agendamentos")
        .insert({
            empresa_id: dados.empresa_id,
            usuario_id: dados.usuario_id,
            pet_id: dados.pet_id,
            servico_id: dados.servico_id,

            data_inicio: dados.data_inicio,
            horario_inicio: dados.horario_inicio,
            data_fim: dados.data_fim,
            horario_fim: dados.horario_fim,

            quantidade: dados.quantidade,
            valor_unitario: dados.valor_unitario,
            valor_total: dados.valor_total,
            valor_sinal: dados.valor_sinal,

            status: "aguardando_avaliacao",

            observacoes: dados.observacoes,
        })
        .select()
        .single();

    if (error) {
        throw new Error(
            `Erro ao criar agendamento: ${error.message}`
        );
    }

    return data;
}



/**
 * Busca os agendamentos da empresa para a área administrativa.
 */
export async function buscarAgendamentosEmpresa(empresaId) {
    if (!empresaId) {
        throw new Error("A empresa não foi identificada.");
    }

    const { data: agendamentos, error } = await supabase
        .from("agendamentos")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("data_inicio", { ascending: false });

    if (error) {
        throw new Error(
            `Erro ao buscar agendamentos: ${error.message}`
        );
    }

    if (!agendamentos || agendamentos.length === 0) {
        return [];
    }

    // Busca os pagamentos vinculados aos agendamentos.
    const agendamentoIds = agendamentos.map((item) => item.id);

    const { data: pagamentos, error: pagamentosError } = await supabase
        .from("pagamentos")
        .select("id, agendamento_id, tipo, valor, status, pago_em, forma_pagamento_id")
        .in("agendamento_id", agendamentoIds)
        .in("tipo", ["sinal", "restante"]);

    if (pagamentosError) {
        throw new Error(
            `Erro ao buscar pagamentos dos agendamentos: ${pagamentosError.message}`
        );
    }

    const pagamentosSinal = new Map();
    const pagamentosRestante = new Map();

    (pagamentos ?? []).forEach((pagamento) => {
        if (pagamento.tipo === "sinal") {
            pagamentosSinal.set(pagamento.agendamento_id, pagamento);
        }

        if (pagamento.tipo === "restante") {
            pagamentosRestante.set(pagamento.agendamento_id, pagamento);
        }
    });

    // Obtém os IDs necessários para buscar os dados relacionados.
    const usuarioIds = [
        ...new Set(agendamentos.map((item) => item.usuario_id)),
    ];

    const petIds = [
        ...new Set(agendamentos.map((item) => item.pet_id)),
    ];

    const servicoIds = [
        ...new Set(agendamentos.map((item) => item.servico_id)),
    ];

    // Busca tutores, pets e serviços em paralelo.
    const [usuariosResult, petsResult, servicosResult] =
        await Promise.all([
            supabase
                .from("usuarios")
                .select("id, nome, email, telefone")
                .in("id", usuarioIds),

            supabase
                .from("pets")
                .select("id, nome, raca, idade, peso, porte, sexo, castrado, descricao")
                .in("id", petIds),

            supabase
                .from("servicos")
                .select("id, nome, tipo")
                .in("id", servicoIds),
        ]);

    const resultados = [
        usuariosResult,
        petsResult,
        servicosResult,
    ];

    const erroBusca = resultados.find((resultado) => resultado.error);

    if (erroBusca) {
        throw new Error(
            `Erro ao buscar dados relacionados: ${erroBusca.error.message}`
        );
    }

    // Cria mapas para localizar os dados sem consultas adicionais.
    const usuarios = new Map(
        (usuariosResult.data ?? []).map((item) => [item.id, item])
    );

    const pets = new Map(
        (petsResult.data ?? []).map((item) => [item.id, item])
    );

    const servicos = new Map(
        (servicosResult.data ?? []).map((item) => [item.id, item])
    );

    // Retorna cada agendamento acompanhado dos dados relacionados.
    return agendamentos.map((agendamento) => ({
        ...agendamento,
        tutor: usuarios.get(agendamento.usuario_id) ?? null,
        pet: pets.get(agendamento.pet_id) ?? null,
        servico: servicos.get(agendamento.servico_id) ?? null,
        pagamento_sinal: pagamentosSinal.get(agendamento.id) ?? null,
        pagamento_restante: pagamentosRestante.get(agendamento.id) ?? null,
    }));
}

/**
 * Atualiza o status de um agendamento da empresa.
 */
export async function atualizarStatusAgendamento(
    agendamentoId,
    empresaId,
    novoStatus
) {
    if (!agendamentoId || !empresaId || !novoStatus) {
        throw new Error(
            "Informe o agendamento, a empresa e o novo status."
        );
    }

    const statusPermitidos = [
        "aguardando",
        "aguardando_avaliacao",
        "aguardando_sinal",
        "confirmado",
        "em_andamento",
        "concluido",
        "cancelado",
    ];

    if (!statusPermitidos.includes(novoStatus)) {
        throw new Error("O status informado não é válido.");
    }

    const { data, error } = await supabase
        .from("agendamentos")
        .update({ status: novoStatus })
        .eq("id", agendamentoId)
        .eq("empresa_id", empresaId)
        .select()
        .single();

    if (error) {
        throw new Error(
            `Erro ao atualizar agendamento: ${error.message}`
        );
    }

    return data;
}

export async function verificarAdaptacaoConcluidaEPaga(petId) {
    // Busca as adaptações concluídas do pet.
    const { data: adaptacoes, error: erroAdaptacoes } = await supabase
        .from("adaptacoes_pets")
        .select("id")
        .eq("pet_id", petId)
        .eq("status", "concluida");

    if (erroAdaptacoes) {
        throw erroAdaptacoes;
    }

    // Se não existe adaptação concluída, o pet ainda precisa passar pelo processo.
    if (!adaptacoes || adaptacoes.length === 0) {
        return false;
    }

    const idsAdaptacoes = adaptacoes.map((adaptacao) => adaptacao.id);

    // Verifica se alguma dessas adaptações possui pagamento registrado como pago.
    const { data: pagamentos, error: erroPagamentos } = await supabase
        .from("pagamentos")
        .select("id")
        .in("adaptacao_pet_id", idsAdaptacoes)
        .eq("tipo", "adaptacao")
        .eq("status", "pago")
        .limit(1);

    if (erroPagamentos) {
        throw erroPagamentos;
    }

    return Boolean(pagamentos && pagamentos.length > 0);
}

export async function gerarUrlDocumentoPet(caminhoArquivo) {
    if (!caminhoArquivo) {
        throw new Error("Caminho do documento não informado.");
    }

    const { data, error } = await supabase.storage
        .from("documentos-pets")
        .createSignedUrl(caminhoArquivo, 300);

    if (error) {
        throw new Error(
            `Não foi possível gerar o link do documento: ${error.message}`
        );
    }

    return data.signedUrl;
}

export async function avaliarAgendamento({
    agendamentoId,
    empresaId,
    decisao,
    motivoRecusa = "",
    observacoesAdmin = "",
}) {
    if (!agendamentoId || !empresaId || !decisao) {
        throw new Error("Informe o agendamento, a empresa e a decisão.");
    }

    if (!["aprovar", "recusar"].includes(decisao)) {
        throw new Error("A decisão informada não é válida.");
    }

    if (decisao === "recusar" && !motivoRecusa.trim()) {
        throw new Error("Informe o motivo da recusa.");
    }

    // Identifica o usuário autenticado.
    const { data: authData, error: authError } =
        await supabase.auth.getUser();

    if (authError || !authData.user) {
        throw new Error("Não foi possível identificar o usuário autenticado.");
    }

    // Busca o ID do perfil na tabela usuarios.
    const { data: usuario, error: usuarioError } = await supabase
        .from("usuarios")
        .select("id")
        .eq("auth_user_id", authData.user.id)
        .maybeSingle();

    if (usuarioError || !usuario) {
        throw new Error("Não foi possível identificar o perfil da equipe.");
    }

    // Busca o agendamento.
    const { data: agendamento, error: agendamentoError } = await supabase
        .from("agendamentos")
        .select("id, status, servico_id, valor_sinal")
        .eq("id", agendamentoId)
        .eq("empresa_id", empresaId)
        .single();

    if (agendamentoError || !agendamento) {
        throw new Error("Agendamento não encontrado.");
    }

    // Busca o tipo do serviço.
    const { data: servico, error: servicoError } = await supabase
        .from("servicos")
        .select("tipo")
        .eq("id", agendamento.servico_id)
        .eq("empresa_id", empresaId)
        .single();

    if (servicoError || !servico) {
        throw new Error("Não foi possível identificar o serviço.");
    }

    const agora = new Date().toISOString();

    // RECUSAR AGENDAMENTO
    if (decisao === "recusar") {
        if (agendamento.status !== "aguardando_avaliacao") {
            throw new Error(
                "Somente solicitações aguardando avaliação podem ser recusadas."
            );
        }

        const { data, error } = await supabase
            .from("agendamentos")
            .update({
                status: "cancelado",
                motivo_recusa: motivoRecusa.trim(),
                observacoes_admin: observacoesAdmin.trim() || null,
                avaliado_por: usuario.id,
                avaliado_em: agora,
            })
            .eq("id", agendamentoId)
            .eq("empresa_id", empresaId)
            .eq("status", "aguardando_avaliacao")
            .select()
            .single();

        if (error) {
            throw new Error(
                `Erro ao recusar agendamento: ${error.message}`
            );
        }

        return data;
    }

    if (servico.tipo === "hospedagem") {
        if (
            agendamento.status !== "aguardando_avaliacao" &&
            agendamento.status !== "aguardando_sinal"
        ) {
            throw new Error(
                "Este agendamento não está disponível para aprovação."
            );
        }

        const valorSinal = Number(agendamento.valor_sinal);

        if (!Number.isFinite(valorSinal) || valorSinal <= 0) {
            throw new Error(
                "O valor do sinal não foi calculado corretamente para esta hospedagem."
            );
        }

        // Atualiza o status somente na primeira aprovação.
        if (agendamento.status === "aguardando_avaliacao") {
            const { error } = await supabase
                .from("agendamentos")
                .update({
                    status: "aguardando_sinal",
                    observacoes_admin: observacoesAdmin.trim() || null,
                    avaliado_por: usuario.id,
                    avaliado_em: agora,
                })
                .eq("id", agendamentoId)
                .eq("empresa_id", empresaId)
                .eq("status", "aguardando_avaliacao");

            if (error) {
                throw new Error(
                    `Erro ao aprovar hospedagem: ${error.message}`
                );
            }
        }

        // Verifica se o sinal já foi registrado.
        const { data: sinalExistente, error: sinalBuscaError } =
            await supabase
                .from("pagamentos")
                .select("id")
                .eq("agendamento_id", agendamentoId)
                .eq("tipo", "sinal")
                .maybeSingle();

        if (sinalBuscaError) {
            throw new Error(
                `Erro ao verificar sinal: ${sinalBuscaError.message}`
            );
        }

        // Cria o sinal somente se ainda não existir.
        if (!sinalExistente) {
            const { error: pagamentoError } = await supabase
                .from("pagamentos")
                .insert({
                    agendamento_id: agendamentoId,
                    tipo: "sinal",
                    valor: valorSinal,
                    status: "pendente",
                    observacoes: "Sinal da hospedagem.",
                });

            if (pagamentoError) {
                throw new Error(
                    `Hospedagem aprovada, mas não foi possível registrar o sinal: ${pagamentoError.message}`
                );
            }
        }

        return { ...agendamento, status: "aguardando_sinal" };
    }

    if (agendamento.status !== "aguardando_avaliacao") {
        throw new Error(
            "Somente solicitações aguardando avaliação podem ser aprovadas."
        );
    }

    const { data, error } = await supabase
        .from("agendamentos")
        .update({
            status: "confirmado",
            observacoes_admin: observacoesAdmin.trim() || null,
            avaliado_por: usuario.id,
            avaliado_em: agora,
        })
        .eq("id", agendamentoId)
        .eq("empresa_id", empresaId)
        .eq("status", "aguardando_avaliacao")
        .select()
        .single();

    if (error) {
        throw new Error(
            `Erro ao aprovar agendamento: ${error.message}`
        );
    }

    return data;
}


/**
 * Busca as formas de pagamento ativas da empresa.
 */
export async function buscarFormasPagamento(empresaId) {
    if (!empresaId) {
        throw new Error("A empresa não foi identificada.");
    }

    const { data, error } = await supabase
        .from("formas_pagamento")
        .select("id, nome, tipo")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("nome");

    if (error) {
        throw new Error(
            `Erro ao buscar formas de pagamento: ${error.message}`
        );
    }

    return data ?? [];
}

/**
 * Registra o recebimento do sinal de uma hospedagem.
 * Após confirmar o pagamento, atualiza o agendamento para confirmado.
 */
export async function registrarPagamentoSinal({
    agendamentoId,
    empresaId,
    formaPagamentoId,
}) {
    if (!agendamentoId || !empresaId || !formaPagamentoId) {
        throw new Error(
            "Informe o agendamento, a empresa e a forma de pagamento."
        );
    }

    // Busca o agendamento.
    const { data: agendamento, error: agendamentoError } =
        await supabase
            .from("agendamentos")
            .select("id, status, valor_sinal")
            .eq("id", agendamentoId)
            .eq("empresa_id", empresaId)
            .single();

    if (agendamentoError || !agendamento) {
        throw new Error("Agendamento não encontrado.");
    }

    if (
        agendamento.status !== "aguardando_sinal" &&
        agendamento.status !== "confirmado"
    ) {
        throw new Error(
            "Este agendamento não está aguardando o recebimento do sinal."
        );
    }

    // Verifica se a forma de pagamento pertence à empresa e está ativa.
    const { data: formaPagamento, error: formaError } =
        await supabase
            .from("formas_pagamento")
            .select("id")
            .eq("id", formaPagamentoId)
            .eq("empresa_id", empresaId)
            .eq("ativo", true)
            .single();

    if (formaError || !formaPagamento) {
        throw new Error(
            "A forma de pagamento selecionada não está disponível."
        );
    }

    // Busca o registro do sinal.
    const { data: sinais, error: sinalError } =
        await supabase
            .from("pagamentos")
            .select("id, valor, status, forma_pagamento_id")
            .eq("agendamento_id", agendamentoId)
            .eq("tipo", "sinal");

    if (sinalError) {
        throw new Error(
            `Erro ao buscar sinal: ${sinalError.message}`
        );
    }

    if (!sinais || sinais.length === 0) {
        throw new Error(
            "Não existe um registro de sinal para este agendamento."
        );
    }

    if (sinais.length > 1) {
        throw new Error(
            "Foram encontrados vários registros de sinal. Verifique os pagamentos antes de continuar."
        );
    }

    const sinal = sinais[0];

    if (sinal.status === "cancelado") {
        throw new Error(
            "Este sinal está cancelado e não pode ser recebido."
        );
    }

    // Atualiza o pagamento somente se ainda estiver pendente.
    if (sinal.status === "pendente") {
        const { data: pagamentoAtualizado, error: pagamentoError } =
            await supabase
                .from("pagamentos")
                .update({
                    status: "pago",
                    forma_pagamento_id: formaPagamentoId,
                    pago_em: new Date().toISOString(),
                })
                .eq("id", sinal.id)
                .eq("agendamento_id", agendamentoId)
                .eq("status", "pendente")
                .select()
                .maybeSingle();

        if (pagamentoError) {
            throw new Error(
                `Erro ao registrar o recebimento do sinal: ${pagamentoError.message}`
            );
        }

        if (!pagamentoAtualizado) {
            throw new Error(
                "O sinal não foi atualizado. Verifique se ele já foi recebido."
            );
        }
    } else if (sinal.status !== "pago") {
        throw new Error("O status do pagamento não é válido.");
    }

    // Se já estava confirmado, não precisa atualizar novamente.
    if (agendamento.status === "confirmado") {
        return {
            sucesso: true,
            pagamento: sinal,
            agendamento,
        };
    }

    // Confirma a hospedagem após o recebimento do sinal.
    const { data: agendamentoAtualizado, error: atualizacaoError } =
        await supabase
            .from("agendamentos")
            .update({
                status: "confirmado",
            })
            .eq("id", agendamentoId)
            .eq("empresa_id", empresaId)
            .eq("status", "aguardando_sinal")
            .select()
            .maybeSingle();

    if (atualizacaoError || !agendamentoAtualizado) {
        throw new Error(
            "O sinal foi registrado como pago, mas não foi possível confirmar o agendamento. Atualize a tela e verifique o status antes de tentar novamente."
        );
    }

    return {
        sucesso: true,
        pagamento: sinal,
        agendamento: agendamentoAtualizado,
    };
}


export async function registrarPagamentoRestante({
    agendamentoId,
    empresaId,
    formaPagamentoId,
}) {
    if (!agendamentoId || !empresaId || !formaPagamentoId) {
        throw new Error("Dados necessários para registrar o pagamento não foram informados.");
    }

    // 1. Buscar o agendamento
    const { data: agendamento, error: agendamentoError } = await supabase
        .from("agendamentos")
        .select("id, status, valor_total, valor_sinal")
        .eq("id", agendamentoId)
        .eq("empresa_id", empresaId)
        .maybeSingle();

    if (agendamentoError) {
        throw new Error(`Erro ao buscar agendamento: ${agendamentoError.message}`);
    }

    if (!agendamento) {
        throw new Error("Agendamento não encontrado.");
    }

    if (agendamento.status !== "confirmado") {
        throw new Error("A hospedagem precisa estar confirmada para registrar o saldo.");
    }

    // 2. Conferir se o sinal foi pago
    const { data: pagamentosSinal, error: sinalError } = await supabase
        .from("pagamentos")
        .select("id, status")
        .eq("agendamento_id", agendamentoId)
        .eq("tipo", "sinal");

    if (sinalError) {
        throw new Error(`Erro ao consultar sinal: ${sinalError.message}`);
    }

    if (!pagamentosSinal || pagamentosSinal.length !== 1) {
        throw new Error("Não foi possível identificar um único pagamento de sinal.");
    }

    if (pagamentosSinal[0].status !== "pago") {
        throw new Error("O sinal da hospedagem ainda não foi registrado como pago.");
    }

    // 3. Calcular o saldo
    const valorTotal = Number(agendamento.valor_total);
    const valorSinal = Number(agendamento.valor_sinal);
    const valorRestante = Number((valorTotal - valorSinal).toFixed(2));

    if (!Number.isFinite(valorRestante) || valorRestante <= 0) {
        throw new Error("O valor restante da hospedagem é inválido.");
    }

    // 4. Validar a forma de pagamento
    const { data: formaPagamento, error: formaError } = await supabase
        .from("formas_pagamento")
        .select("id")
        .eq("id", formaPagamentoId)
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .maybeSingle();

    if (formaError) {
        throw new Error(`Erro ao validar forma de pagamento: ${formaError.message}`);
    }

    if (!formaPagamento) {
        throw new Error("Forma de pagamento inválida ou inativa.");
    }

    // 5. Verificar se já existe pagamento do saldo
    const { data: pagamentosRestante, error: restanteError } = await supabase
        .from("pagamentos")
        .select("id, status")
        .eq("agendamento_id", agendamentoId)
        .eq("tipo", "restante");

    if (restanteError) {
        throw new Error(`Erro ao consultar saldo: ${restanteError.message}`);
    }

    if (pagamentosRestante.length > 1) {
        throw new Error("Existem vários registros de saldo para este agendamento. Verifique os pagamentos.");
    }

    if (pagamentosRestante.length === 1) {
        if (pagamentosRestante[0].status === "pago") {
            throw new Error("O saldo desta hospedagem já foi registrado como pago.");
        }

        if (pagamentosRestante[0].status === "cancelado") {
            throw new Error("O pagamento do saldo está cancelado. Verifique o registro antes de continuar.");
        }

        const { data: pagamentoAtualizado, error: atualizarError } = await supabase
            .from("pagamentos")
            .update({
                valor: valorRestante,
                status: "pago",
                forma_pagamento_id: formaPagamentoId,
                pago_em: new Date().toISOString(),
            })
            .eq("id", pagamentosRestante[0].id)
            .eq("status", "pendente")
            .select()
            .maybeSingle();

        if (atualizarError) {
            throw new Error(`Erro ao atualizar pagamento: ${atualizarError.message}`);
        }

        if (!pagamentoAtualizado) {
            throw new Error("Não foi possível atualizar o pagamento. Verifique se ele já foi alterado.");
        }

        return pagamentoAtualizado;
    }

    // 6. Criar o registro do saldo como pago
    const { data: pagamento, error: pagamentoError } = await supabase
        .from("pagamentos")
        .insert({
            agendamento_id: agendamentoId,
            forma_pagamento_id: formaPagamentoId,
            tipo: "restante",
            valor: valorRestante,
            status: "pago",
            pago_em: new Date().toISOString(),
        })
        .select()
        .single();

    if (pagamentoError) {
        throw new Error(`Erro ao registrar pagamento restante: ${pagamentoError.message}`);
    }

    return pagamento;
}


/**
 * Busca os agendamentos do tutor autenticado.
 * Retorna também os dados do pet e do serviço.
 */
export async function buscarAgendamentosUsuario(usuarioId) {
    if (!usuarioId) {
        throw new Error("Não foi possível identificar o usuário.");
    }

    // 1. Buscar os agendamentos do tutor.
    const { data: agendamentos, error } = await supabase
        .from("agendamentos")
        .select("*")
        .eq("usuario_id", usuarioId)
        .order("data_inicio", { ascending: false });

    if (error) {
        throw new Error(
            `Erro ao buscar histórico: ${error.message}`
        );
    }

    if (!agendamentos || agendamentos.length === 0) {
        return [];
    }

    // 2. Separar os IDs dos pets e serviços.
    const petIds = [
        ...new Set(agendamentos.map((item) => item.pet_id)),
    ];

    const servicoIds = [
        ...new Set(agendamentos.map((item) => item.servico_id)),
    ];

    // 3. Buscar pets e serviços.
    const [petsResult, servicosResult] = await Promise.all([
        supabase
            .from("pets")
            .select("id, nome, raca")
            .in("id", petIds),

        supabase
            .from("servicos")
            .select("id, nome, tipo")
            .in("id", servicoIds),
    ]);

    if (petsResult.error) {
        throw new Error(
            `Erro ao buscar pets: ${petsResult.error.message}`
        );
    }

    if (servicosResult.error) {
        throw new Error(
            `Erro ao buscar serviços: ${servicosResult.error.message}`
        );
    }

    // 4. Criar mapas para relacionar os dados.
    const pets = new Map(
        (petsResult.data ?? []).map((pet) => [pet.id, pet])
    );

    const servicos = new Map(
        (servicosResult.data ?? []).map((servico) => [
            servico.id,
            servico,
        ])
    );

    // 5. Retornar os agendamentos com os dados relacionados.
    return agendamentos.map((agendamento) => ({
        ...agendamento,
        pet: pets.get(agendamento.pet_id) ?? null,
        servico: servicos.get(agendamento.servico_id) ?? null,
    }));
}
