
import { useEffect, useState } from "react";
import {
    UserRound,
    Mail,
    Phone,
    Pencil,
    Save,
    X,
    ShieldCheck,
    CheckCircle2,
    AlertCircle,
} from "lucide-react";

import { useAuth } from "../contexts/AuthContext";

export default function Perfil() {
    const {
        usuario,
        carregando,
        atualizarPerfil,
    } = useAuth();

    const [editando, setEditando] = useState(false);
    const [nome, setNome] = useState("");
    const [telefone, setTelefone] = useState("");
    const [salvando, setSalvando] = useState(false);
    const [mensagem, setMensagem] = useState("");
    const [erro, setErro] = useState("");

    // Mantém os campos sincronizados com os dados do contexto.
    useEffect(() => {
        if (usuario) {
            setNome(usuario.nome || "");
            setTelefone(usuario.telefone || "");
        }
    }, [usuario]);

    function iniciarEdicao() {
        setNome(usuario.nome || "");
        setTelefone(usuario.telefone || "");
        setMensagem("");
        setErro("");
        setEditando(true);
    }

    function cancelarEdicao() {
        setNome(usuario.nome || "");
        setTelefone(usuario.telefone || "");
        setErro("");
        setEditando(false);
    }

    async function salvarPerfil(event) {
        event.preventDefault();

        setErro("");
        setMensagem("");

        if (!nome.trim()) {
            setErro("Informe seu nome.");
            return;
        }

        try {
            setSalvando(true);

            await atualizarPerfil({
                nome,
                telefone,
            });

            setEditando(false);
            setMensagem("Seus dados foram atualizados com sucesso!");
        } catch (error) {
            setErro(error.message || "Não foi possível atualizar seu perfil.");
        } finally {
            setSalvando(false);
        }
    }

    if (carregando) {
        return (
            <main className="ml-64 min-h-screen bg-[#FAF7FA] p-8">
                <p className="text-gray-500">Carregando seu perfil...</p>
            </main>
        );
    }

    if (!usuario) {
        return (
            <main className="ml-64 min-h-screen bg-[#FAF7FA] p-8">
                <p className="text-gray-600">
                    Usuário não encontrado.
                </p>
            </main>
        );
    }

    const inicial = usuario.nome?.charAt(0)?.toUpperCase() || "U";

    return (
        <main className="min-h-screen bg-[#FAF7FA] px-6 py-8 md:px-10">

            {/* Cabeçalho */}
            <section className="mb-8">
                <span className="text-sm font-semibold uppercase tracking-wider text-[#947091]">
                    Área do tutor
                </span>

                <h1 className="mt-2 text-3xl font-bold text-[#705570]">
                    Meu perfil
                </h1>

                <p className="mt-2 text-[#514653]">
                    Consulte e mantenha seus dados pessoais atualizados.
                </p>
            </section>

            {/* Cartão de identificação */}
            <section className="mb-6 overflow-hidden rounded-2xl bg-[#a86ca3] p-6 text-white shadow-sm md:p-8">
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-white/15 text-3xl font-bold">
                        {inicial}
                    </div>

                    <div className="text-center sm:text-left">
                        <p className="text-sm text-[#F5EFF5]">
                            Bem-vindo(a) à sua área pessoal
                        </p>

                        <h2 className="mt-1 text-2xl font-bold">
                            {usuario.nome}
                        </h2>

                        <p className="mt-1 text-sm text-[#F5EFF5]">
                            Tutor CasaPet104
                        </p>
                    </div>
                </div>
            </section>

            {/* Mensagens */}
            {mensagem && (
                <div className="mb-5 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
                    <CheckCircle2 size={20} />
                    <p className="text-sm">{mensagem}</p>
                </div>
            )}

            {erro && (
                <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                    <AlertCircle size={20} />
                    <p className="text-sm">{erro}</p>
                </div>
            )}

            {/* Dados pessoais */}
            <section className="rounded-2xl border border-[#E8DDE8] bg-white p-6 shadow-sm md:p-8">

                <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-xl font-bold text-[#705570]">
                            Dados pessoais
                        </h2>

                        <p className="mt-1 text-sm text-[#514653]">
                            Suas informações de cadastro.
                        </p>
                    </div>

                    {!editando && (
                        <button
                            type="button"
                            onClick={iniciarEdicao}
                            className="flex items-center justify-center gap-2 rounded-xl bg-[#a86ca3] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#947091]" >
                            <Pencil size={17} />
                            Editar perfil
                        </button>
                    )}
                </div>

                <form onSubmit={salvarPerfil}>
                    <div className="grid gap-6 md:grid-cols-2">

                        {/* Nome */}
                        <div>
                            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#705570]">
                                <UserRound size={17} className="text-[#947091]" />
                                Nome completo
                            </label>

                            {editando ? (
                                <input
                                    type="text"
                                    value={nome}
                                    onChange={(event) => setNome(event.target.value)}
                                    placeholder="Digite seu nome"
                                    required
                                    className="w-full rounded-xl border border-[#E8DDE8] bg-white px-4 py-3 text-[#514653] outline-none transition placeholder:text-gray-400 focus:border-[#5CA2D5] focus:ring-2 focus:ring-[#5CA2D5]/20"/>
                            ) : (
                                    <div className="rounded-xl border border-[#E8DDE8] bg-[#FAF7FA] px-4 py-3 text-[#514653]">
                                    {usuario.nome || "Não informado"}
                                </div>
                            )}
                        </div>

                        {/* E-mail */}
                        <div>
                            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#705570]">
                                <Mail size={17} className="text-[#947091]" />
                                E-mail
                            </label>

                            <div className="rounded-xl border border-[#E8DDE8] bg-[#FAF7FA] px-4 py-3 text-[#514653]">
                                {usuario.email || "Não informado"}
                            </div>

                            <p className="mt-2 text-xs text-[#514653]">
                                O e-mail não pode ser alterado nesta página.
                            </p>
                        </div>

                        {/* Telefone */}
                        <div>
                            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#705570]">
                                <Phone size={17} className="text-[#947091]" />
                                Telefone
                            </label>

                            {editando ? (
                                <input
                                    type="tel"
                                    value={telefone}
                                    onChange={(event) => setTelefone(event.target.value)}
                                    placeholder="(00) 00000-0000"
                                    className="w-full rounded-xl border border-[#E8DDE8] bg-white px-4 py-3 text-[#514653] outline-none transition placeholder:text-gray-400 focus:border-[#5CA2D5] focus:ring-2 focus:ring-[#5CA2D5]/20"
                                />
                            ) : (
                                    <div className="rounded-xl border border-[#E8DDE8] bg-[#FAF7FA] px-4 py-3 text-[#514653]">
                                    {usuario.telefone || "Não informado"}
                                </div>
                            )}
                        </div>

                    </div>

                    {/* Botões de edição */}
                    {editando && (
                        <div className="mt-8 flex flex-col justify-end gap-3 border-t border-[#E8DDE8] pt-6 sm:flex-row">

                            <button
                                type="button"
                                onClick={cancelarEdicao}
                                disabled={salvando}
                                className="flex items-center justify-center gap-2 rounded-xl border border-[#E8DDE8] bg-white px-5 py-3 text-sm font-semibold text-[#705570] transition hover:bg-[#F5EFF5] disabled:cursor-not-allowed disabled:opacity-50">
                                <X size={17} />
                                Cancelar
                            </button>

                            <button
                                type="submit"
                                disabled={salvando}
                                className="flex items-center justify-center gap-2 rounded-xl bg-[#347fe0] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3788c2] disabled:cursor-not-allowed disabled:opacity-60">
                                <Save size={17} />
                                {salvando ? "Salvando..." : "Salvar alterações"}
                            </button>

                        </div>
                    )}
                </form>
            </section>

            {/* Segurança */}
            <section className="mt-6 flex items-start gap-4 rounded-2xl border border-[#D6E8F5] bg-[#EFF6FB] p-5">
                <div className="rounded-xl bg-white p-3 text-[#947091]">
                    <ShieldCheck size={23} />
                </div>

                <div>
                    <h3 className="font-semibold text-[#705570]">
                        Seus dados estão protegidos
                    </h3>

                    <p className="mt-1 text-sm leading-relaxed text-[#514653]">
                        Suas informações pessoais são utilizadas para
                        identificar você e facilitar o atendimento
                        dos seus pets na CasaPet104.
                    </p>
                </div>
            </section>

        </main>
    );
}
