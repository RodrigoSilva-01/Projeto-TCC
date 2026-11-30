
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  PawPrint,
  Clock,
  History as HistoryIcon,
  AlertCircle,
} from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import { buscarAgendamentosUsuario } from "../services/agendamentoService";

const STATUS = {
  aguardando: {
    texto: "Aguardando",
    estilo: "bg-gray-100 text-gray-700",
  },
  aguardando_avaliacao: {
    texto: "Aguardando avaliação",
    estilo: "bg-yellow-100 text-yellow-800",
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

function formatarData(data) {
  if (!data) return "Não informada";

  return new Date(`${data}T00:00:00`).toLocaleDateString("pt-BR");
}

function formatarValor(valor) {
  return Number(valor ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarTipoServico(tipo) {
  const tipos = {
    hospedagem: "Hospedagem",
    creche: "Creche",
    pet_sitter: "Pet sitter",
    dog_walker: "Dog walker",
  };

  return tipos[tipo] || tipo || "Serviço";
}

export default function Historico() {
  const { usuario, carregando } = useAuth();

  const [agendamentos, setAgendamentos] = useState([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(true);
  const [erro, setErro] = useState("");
  const [filtro, setFiltro] = useState("todos");

  useEffect(() => {
    if (carregando) return;

    if (!usuario) {
      setAgendamentos([]);
      setCarregandoHistorico(false);
      return;
    }

    async function carregarHistorico() {
      setCarregandoHistorico(true);
      setErro("");

      try {
        const dados = await buscarAgendamentosUsuario(usuario.id);
        setAgendamentos(dados);
      } catch (error) {
        setErro(error.message);
      } finally {
        setCarregandoHistorico(false);
      }
    }

    carregarHistorico();
  }, [usuario, carregando]);

  const agendamentosFiltrados = useMemo(() => {
    if (filtro === "andamento") {
      return agendamentos.filter((item) =>
        [
          "aguardando",
          "aguardando_avaliacao",
          "aguardando_sinal",
          "confirmado",
          "em_andamento",
        ].includes(item.status)
      );
    }

    if (filtro === "finalizados") {
      return agendamentos.filter((item) =>
        ["concluido", "cancelado"].includes(item.status)
      );
    }

    return agendamentos;
  }, [agendamentos, filtro]);

  if (carregando || carregandoHistorico) {
    return (
      <main className="ml-64 min-h-screen bg-slate-50 p-8">
        <p className="text-gray-500">
          Carregando seu histórico...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8 md:px-10">

      {/* Cabeçalho */}
      <section className="mb-8">
        <span className="text-sm font-semibold uppercase tracking-wider text-blue-600">
          Área do tutor
        </span>

        <h1 className="mt-2 text-3xl font-bold text-[#1B3347]">
          Histórico de agendamentos
        </h1>

        <p className="mt-2 text-gray-500">
          Acompanhe suas solicitações e consulte os serviços
          realizados para seus pets.
        </p>
      </section>

      {/* Resumo */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <CalendarDays size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Total de agendamentos
              </p>
              <p className="text-2xl font-bold text-[#1B3347]">
                {agendamentos.length}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
              <Clock size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Em andamento
              </p>
              <p className="text-2xl font-bold text-[#1B3347]">
                {agendamentos.filter((item) =>
                  [
                    "aguardando",
                    "aguardando_avaliacao",
                    "aguardando_sinal",
                    "confirmado",
                    "em_andamento",
                  ].includes(item.status)
                ).length}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <HistoryIcon size={22} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Concluídos
              </p>
              <p className="text-2xl font-bold text-[#1B3347]">
                {agendamentos.filter(
                  (item) => item.status === "concluido"
                ).length}
              </p>
            </div>
          </div>
        </div>

      </section>

      {/* Lista de agendamentos */}
      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm md:p-7">

        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-[#1B3347]">
              Seus agendamentos
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Consulte os detalhes de cada solicitação.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { valor: "todos", texto: "Todos" },
              { valor: "andamento", texto: "Em andamento" },
              { valor: "finalizados", texto: "Finalizados" },
            ].map((opcao) => (
              <button
                key={opcao.valor}
                onClick={() => setFiltro(opcao.valor)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${filtro === opcao.valor
                    ? "bg-[#1B3347] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
              >
                {opcao.texto}
              </button>
            ))}
          </div>
        </div>

        {erro && (
          <div className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-red-700">
            <AlertCircle size={20} />
            <p>{erro}</p>
          </div>
        )}

        {!erro && agendamentosFiltrados.length === 0 && (
          <div className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <PawPrint size={30} />
            </div>

            <h3 className="text-lg font-semibold text-[#1B3347]">
              Nenhum agendamento encontrado
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              {filtro === "todos"
                ? "Quando você realizar um agendamento, ele aparecerá aqui."
                : "Não existem agendamentos nesta categoria."}
            </p>
          </div>
        )}

        <div className="space-y-4">
          {agendamentosFiltrados.map((item) => {
            const status = STATUS[item.status] || {
              texto: item.status,
              estilo: "bg-gray-100 text-gray-700",
            };

            return (
              <article
                key={item.id}
                className="rounded-xl border border-gray-100 p-5 transition hover:border-blue-200 hover:shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">

                  <div className="flex gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <PawPrint size={24} />
                    </div>

                    <div>
                      <h3 className="font-bold text-[#1B3347]">
                        {item.servico?.nome || "Serviço"}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        {formatarTipoServico(item.servico?.tipo)}
                      </p>

                      <p className="mt-2 text-sm text-gray-700">
                        Pet:{" "}
                        <span className="font-semibold">
                          {item.pet?.nome || "Não informado"}
                        </span>
                      </p>
                    </div>
                  </div>

                  <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${status.estilo}`}>
                    {status.texto}
                  </span>

                </div>

                <div className="mt-5 grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">

                  <div>
                    <p className="text-xs text-gray-400">
                      Data de início
                    </p>
                    <p className="mt-1 text-sm font-medium text-gray-700">
                      {formatarData(item.data_inicio)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-400">
                      Data de término
                    </p>
                    <p className="mt-1 text-sm font-medium text-gray-700">
                      {formatarData(item.data_fim)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-400">
                      Valor do serviço
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#1B3347]">
                      {formatarValor(item.valor_total)}
                    </p>
                  </div>

                </div>
              </article>
            );
          })}
        </div>

      </section>
    </main>
  );
}
