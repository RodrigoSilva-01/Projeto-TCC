import {
    CalendarCheck,
    Settings,
    Users,
    DollarSign,
    DogIcon,
} from "lucide-react";

import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function DashboardAdmin() {
    const {
        usuario,
        ehAdministrador,
    } = useAuth();

    const nome = usuario?.nome?.trim();

    return (
        <div className="min-h-screen bg-[#FAF7FA] p-6 md:p-10">
            <div className="mx-auto max-w-6xl">

                {/* Cabeçalho */}
                <header className="mb-8">
                    <p className="mb-2 text-sm font-medium text-[#947091]">
                        CASAPET104 · ÁREA DA EQUIPE
                    </p>

                    <h1 className="text-3xl font-bold text-[#705570]">
                        Olá{nome ? `, ${nome}` : ""}!
                    </h1>

                    <p className="mt-2 text-[#514653]">
                        Bem-vindo ao painel de gerenciamento da empresa.
                    </p>
                </header>

                {/* Cartões do painel */}
                <section className="grid grid-cols-1 gap-5 md:grid-cols-2">

                    {/* Agendamentos */}
                    <Link
                        to="/admin/agendamentos"
                        className="rounded-2xl border border-[#E8DDE8] bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#D6C5D6] hover:shadow-md"
                    >
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#5CA2D5]">
                            <CalendarCheck size={25} />
                        </div>

                        <h2 className="text-lg font-semibold text-[#705570]">
                            Agendamentos
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-[#514653]">
                            Consulte as solicitações e analise os pedidos
                            enviados pelos tutores.
                        </p>

                        <span className="mt-4 inline-block text-sm font-semibold text-[#5CA2D5] transition hover:text-[#4389BC]">
                            Acessar agendamentos →
                        </span>
                    </Link>

                    {/* Pets e tutores */}
                    {/*<div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#5CA2D5]">
                            <Users size={25} />
                        </div>

                        <h2 className="text-lg font-semibold text-[#705570]">
                            Pets e tutores
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-[#514653]">
                            A consulta administrativa dos pets e tutores
                            será integrada na próxima etapa.
                        </p>
                    </div> */}

                    {/* Adaptações */}
                    <Link
                        to="/admin/adaptacoes"
                        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                    >
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#5CA2D5]">
                            <DogIcon size={25} />
                        </div>

                        <h2 className="text-lg font-semibold text-[#705570]">
                            Adaptações
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-[#514653]">
                            Consulte as solicitações e analise os pedidos
                            enviados pelos tutores.
                        </p>

                        <span className="mt-4 inline-block text-sm font-semibold text-[#5CA2D5] transition hover:text-[#4389BC]">
                            Acessar adaptações →
                        </span>
                    </Link>

                    {/* Configurações — somente administrador */}
                    {ehAdministrador && (
                        <Link
                            to="/admin/configuracoes"
                            className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                        >
                            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#5CA2D5]">
                                <Settings size={25} />
                            </div>

                            <h2 className="text-lg font-semibold text-[#705570]">
                                Configurações da empresa
                            </h2>

                            <p className="mt-2 text-sm leading-6 text-[#514653]">
                                Gerencie horários de funcionamento, serviços,
                                preços, regras de cobrança e capacidade de
                                atendimento.
                            </p>

                            <span className="mt-4 inline-block text-sm font-semibold text-[#5CA2D5] transition hover:text-[#4389BC]">
                                Gerenciar configurações →
                            </span>
                        </Link>
                    )}

                    {/* Financeiro */}
                    <Link
                        to="/admin/financeiro"
                        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                    >
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FB] text-[#5CA2D5]">
                            <DollarSign size={25} />
                        </div>

                        <h2 className="text-lg font-semibold text-[#705570]">
                            Financeiro
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-[#514653]">
                            Consulte os pagamentos, valores recebidos e pendências
                            financeiras da empresa.
                        </p>

                        <span className="mt-4 inline-block text-sm font-semibold text-[#5CA2D5] transition hover:text-[#4389BC]">
                            Acessar financeiro →
                        </span>
                    </Link>

                </section>
            </div>
        </div>
    );
}
