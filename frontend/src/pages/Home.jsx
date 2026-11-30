
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  PawPrint,
  CalendarDays,
  Clock,
  UserRound,
  ArrowRight,
  Heart,
  ShieldCheck,
} from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import { buscarPetsUsuario } from "../services/petService";

export default function Home() {
  const { usuario, carregando } = useAuth();

  const [pets, setPets] = useState([]);
  const [carregandoPets, setCarregandoPets] = useState(true);
  const [erroPets, setErroPets] = useState("");

  // Busca os pets cadastrados pelo tutor.
  useEffect(() => {
    if (carregando) return;

    if (!usuario) {
      setPets([]);
      setCarregandoPets(false);
      return;
    }

    async function carregarPets() {
      setCarregandoPets(true);
      setErroPets("");

      try {
        const dados = await buscarPetsUsuario(usuario.id);
        setPets(dados);
      } catch (error) {
        setErroPets(error.message);
      } finally {
        setCarregandoPets(false);
      }
    }

    carregarPets();
  }, [usuario, carregando]);

  if (carregando) {
    return (
      <main className="ml-64 flex min-h-screen items-center justify-center bg-[#fcf7fc]">
        <p className="text-[#87498c]">Carregando...</p>
      </main>
    );
  }

  const primeiroNome = usuario?.nome?.split(" ")[0] || "Tutor";

  const atalhos = [
    {
      titulo: "Meus pets",
      descricao: "Consulte e gerencie os dados dos seus pets.",
      caminho: "/pets",
      icone: PawPrint,
      cor: "bg-[#EFF6FB] text-[#4ca5e6]",
    },
    {
      titulo: "Agendamentos",
      descricao: "Agende hospedagens e outros serviços.",
      caminho: "/agendamentos",
      icone: CalendarDays,
      cor: "bg-[#F5EFF5] text-[#984aa1]",
    },
    {
      titulo: "Histórico",
      descricao: "Consulte os serviços anteriores.",
      caminho: "/historico",
      icone: Clock,
      cor: "bg-[#EFF6FB] text-[#4ca5e6]",
    },
    {
      titulo: "Meu perfil",
      descricao: "Confira seus dados pessoais.",
      caminho: "/perfil",
      icone: UserRound,
      cor: "bg-[#F5EFF5] text-[#984aa1]",
    },
  ];

  return (
    <main className="min-h-screen bg-[#fcf7fc] px-8 py-8">

      {/* Cabeçalho */}
      <header className="mb-8">
        <p className="text-sm font-medium text-gray-500">
          Área do tutor
        </p>

        <h1 className="mt-1 text-3xl font-bold text-[#87498c]">
          Olá, {primeiroNome}!
        </h1>

        <p className="mt-2 text-gray-500">
          Que bom ter você por aqui. Vamos cuidar do seu melhor amigo?
        </p>
      </header>

      {/* Banner principal */}
      <section className="relative overflow-hidden rounded-2xl bg-[#a86ca3] p-8 text-white shadow-sm">

        <div className="relative z-10 max-w-xl">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm">
            <Heart size={16} />
            Cuidado, carinho e segurança
          </span>

          <h2 className="text-3xl font-bold leading-tight">
            Seu pet merece uma experiência especial!
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-gray-200">
            Conte com a CasaPet104 para proporcionar momentos
            de diversão, conforto e muito carinho ao seu melhor amigo.
          </p>

          <Link to="/agendamentos" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#4ca5e6] px-5 py-3 font-semibold text-white transition hover:bg-[#4090c9]" >
            Agendar serviço
            <ArrowRight size={18} />
          </Link>
        </div>

        <PawPrint
          size={190}
          className="absolute -bottom-12 -right-8 text-white/10"
        />
      </section>

      {/* Meus pets */}
      <section className="mt-10">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#87498c]">
              Meus companheiros
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Conheça os pets cadastrados na sua conta.
            </p>
          </div>

          <Link
            to="/pets"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#3A5FF5] transition hover:text-[#1B3347]">
            Ver todos
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Carregando pets */}
        {carregandoPets && (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-sm text-gray-500">
              Carregando seus pets...
            </p>
          </div>
        )}

        {/* Erro ao carregar */}
        {!carregandoPets && erroPets && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            Não foi possível carregar seus pets: {erroPets}
          </div>
        )}

        {/* Nenhum pet cadastrado */}
        {!carregandoPets && !erroPets && pets.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-5 py-10 text-center">

            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EFF6FB] text-[#4ca5e6]">
              <PawPrint size={28} />
            </div>

            <h3 className="font-semibold text-[#87498c]">
              Você ainda não cadastrou nenhum pet
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              Cadastre seu companheiro para manter as informações
              dele organizadas na CasaPet104.
            </p>

            <Link
              to="/pets"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#4ca5e6]">
              Cadastrar meu pet
              <ArrowRight size={16} />
            </Link>
          </div>
        )}

        {/* Cards dos pets */}
        {!carregandoPets && !erroPets && pets.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

            {pets.map((pet) => (
              <article
                key={pet.id}
                className="group rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex items-center gap-4">

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#4ca5e6]">
                    <PawPrint size={30} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold text-[#87498c]">
                      {pet.nome}
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      {pet.raca || "Raça não informada"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">

                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">
                      Idade
                    </p>

                    <p className="mt-1 text-sm font-semibold text-gray-800">
                      {pet.idade != null
                        ? `${pet.idade} anos`
                        : "Não informada"}
                    </p>
                  </div>

                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">
                      Peso
                    </p>

                    <p className="mt-1 text-sm font-semibold text-gray-800">
                      {pet.peso != null
                        ? `${pet.peso} kg`
                        : "Não informado"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 border-t border-gray-100 pt-4">
                  <Link
                    to={`/pets/${pet.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#984aa1] px-4 py-2.5 text-sm font-medium text-[#87498c] transition hover:bg-[#984aa1] hover:text-white">
                    Ver detalhes
                    <ArrowRight
                      size={16}
                      className="transition group-hover:translate-x-1"
                    />
                  </Link>
                </div>
              </article>
            ))}

          </div>
        )}
      </section>

      {/* Acessos rápidos */}
      <section className="mt-10">

        <div className="mb-5">
          <h2 className="text-xl font-bold text-[#87498c]">
            Acesso rápido
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Encontre facilmente o que você precisa.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {atalhos.map((atalho) => {
            const Icone = atalho.icone;

            return (
              <Link
                key={atalho.titulo}
                to={atalho.caminho}
                className="group rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${atalho.cor}`}>
                  <Icone size={24} />
                </div>

                <h3 className="font-semibold text-[#87498c]">
                  {atalho.titulo}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-gray-500">
                  {atalho.descricao}
                </p>

                <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#4ca5e6]">
                  Acessar
                  <ArrowRight
                    size={16}
                    className="transition group-hover:translate-x-1"
                  />
                </div>
              </Link>
            );
          })}

        </div>
      </section>

      {/* Informativo */}
      <section className="mt-10 rounded-xl border border-[#E8EDF2] bg-white p-6">

        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-600">
            <ShieldCheck size={26} />
          </div>

          <div>
            <h2 className="font-bold text-[#87498c]">
              Aqui seu pet está em boas mãos!
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Na CasaPet104, priorizamos o bem-estar, a segurança
              e o carinho em cada momento. Nossa equipe está
              preparada para cuidar do seu pet com atenção especial.
            </p>
          </div>
        </div>
      </section>
      
    </main>
  );
}
