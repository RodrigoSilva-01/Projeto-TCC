
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PawPrint, ShieldCheck, UserPlus } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import {
    cadastrarUsuario,
    vincularUsuarioEmpresaPorSlug,
} from "../services/authService";

function AuthCard({ children }) {
    return (
        <div className="w-full max-w-md rounded-3xl border border-[#E8DDE8] bg-white p-7 shadow-xl shadow-[#705570]/10 sm:p-9">
            {children}
        </div>
    );
}

function AuthInput({
    label,
    type = "text",
    name,
    value,
    onChange,
    placeholder,
    required = false,
}) {
    return (
        <div className="flex flex-col gap-2">
            <label
                htmlFor={name}
                className="text-sm font-semibold text-[#705570]"
            >
                {label}
            </label>

            <input
                id={name}
                type={type}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                className="w-full rounded-xl border border-[#E8DDE8] bg-[#FAF7FA] px-4 py-3 text-sm text-[#514653] outline-none transition duration-200 placeholder:text-gray-400 hover:border-[#D6C5D6] focus:border-[#5CA2D5] focus:bg-white focus:ring-4 focus:ring-[#5CA2D5]/10"
            />
        </div>
    );
}

function AuthButton({
    children,
    disabled = false,
}) {
    return (
        <button
            type="submit"
            disabled={disabled}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#5CA2D5] px-4 py-3.5 font-semibold text-white shadow-md shadow-[#5CA2D5]/20 transition duration-200 hover:-translate-y-0.5 hover:bg-[#4389BC] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
            {children}
        </button>
    );
}

export default function Cadastro() {
    const [nome, setNome] = useState("");
    const [telefone, setTelefone] = useState("");
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");

    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(false);

    const { slug } = useParams();
    const navigate = useNavigate();

    const { atualizarVinculosEmpresa } = useAuth();

    async function handleSubmit(event) {
        event.preventDefault();

        setErro("");

        try {
            setCarregando(true);

            const data = await cadastrarUsuario({
                nome,
                telefone,
                email,
                senha,
                slug,
            });

            if (data.session && slug) {
                await vincularUsuarioEmpresaPorSlug(slug);
                await atualizarVinculosEmpresa();

                navigate("/redirecionar", { replace: true });
                return;
            }

            if (!data.session && slug) {
                alert(
                    "Cadastro realizado! Confirme seu e-mail e depois entre pelo link desta empresa."
                );

                return;
            }

            alert("Cadastro realizado com sucesso!");

        } catch (error) {
            setErro(error.message);

        } finally {
            setCarregando(false);
        }
    }

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF7FA] px-4 py-10 sm:px-6">

            {/* Elementos decorativos do fundo */}
            <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-[#947091]/10 blur-3xl" />

            <div className="pointer-events-none absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-[#5CA2D5]/10 blur-3xl" />

            <div className="relative grid w-full max-w-5xl items-stretch overflow-hidden rounded-3xl border border-[#E8DDE8] bg-white shadow-2xl shadow-[#705570]/10 lg:grid-cols-2">

                {/* Painel de apresentação */}
                <div className="relative hidden flex-col justify-between overflow-hidden bg-[#7a5061] p-10 text-white lg:flex xl:p-12">

                    {/* Círculos decorativos */}
                    <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full `border-35` border-white/5" />

                    <div className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full `border-45` border-white/5" />

                    <div className="relative z-10">

                        <div className="mb-12 flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                                <PawPrint size={27} />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold tracking-wide">
                                    CasaPet104
                                </h2>

                                <p className="text-xs text-white/70">
                                    Hospedagem com amor
                                </p>
                            </div>
                        </div>

                        <span className="mb-4 inline-block rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium tracking-wide text-white/90">
                            FAÇA PARTE DA NOSSA FAMÍLIA
                        </span>

                        <h1 className="max-w-sm text-4xl font-bold leading-tight xl:text-5xl">
                            Um novo espaço de cuidado para seu melhor amigo.
                        </h1>

                        <p className="mt-6 max-w-sm text-base leading-relaxed text-white/75">
                            Crie sua conta para cadastrar seu pet,
                            solicitar serviços e acompanhar sua rotina
                            na CasaPet104.
                        </p>
                    </div>

                    <div className="relative z-10 mt-12 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                            <ShieldCheck size={23} />
                        </div>

                        <div>
                            <p className="text-sm font-semibold">
                                Mais tranquilidade para você
                            </p>

                            <p className="mt-0.5 text-xs text-white/70">
                                Acompanhe os cuidados do seu pet.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Área do formulário */}
                <div className="flex items-center justify-center p-5 sm:p-8 lg:p-10">

                    <AuthCard>

                        {/* Marca compacta para telas menores */}
                        <div className="mb-7 flex items-center gap-3 lg:hidden">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EFF5] text-[#947091]">
                                <PawPrint size={24} />
                            </div>

                            <div>
                                <h2 className="text-lg font-bold text-[#705570]">
                                    CasaPet104
                                </h2>

                                <p className="text-xs text-[#514653]">
                                    Hospedagem com amor
                                </p>
                            </div>
                        </div>

                        <div className="mb-7">
                            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EFF5] text-[#947091]">
                                <UserPlus size={22} />
                            </div>

                            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#947091]">
                                Área do tutor
                            </span>

                            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#705570]">
                                Crie sua conta
                            </h1>

                            <p className="mt-2 text-sm leading-relaxed text-[#514653]">
                                Preencha seus dados para começar a utilizar
                                os serviços da CasaPet104.
                            </p>
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-4"
                        >
                            <AuthInput
                                label="Nome completo"
                                name="nome"
                                value={nome}
                                onChange={(event) =>
                                    setNome(event.target.value)
                                }
                                placeholder="Digite seu nome"
                                required
                            />

                            <AuthInput
                                label="Telefone"
                                type="tel"
                                name="telefone"
                                value={telefone}
                                onChange={(event) =>
                                    setTelefone(event.target.value)
                                }
                                placeholder="Digite seu telefone"
                                required
                            />

                            <AuthInput
                                label="E-mail"
                                type="email"
                                name="email"
                                value={email}
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                placeholder="Digite seu e-mail"
                                required
                            />

                            <AuthInput
                                label="Senha"
                                type="password"
                                name="senha"
                                value={senha}
                                onChange={(event) =>
                                    setSenha(event.target.value)
                                }
                                placeholder="Crie uma senha"
                                required
                            />

                            {erro && (
                                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                                    <p className="text-sm leading-relaxed text-red-600">
                                        {erro}
                                    </p>
                                </div>
                            )}

                            <AuthButton disabled={carregando}>
                                {carregando
                                    ? "Cadastrando..."
                                    : "Criar minha conta"}
                            </AuthButton>
                        </form>

                        <div className="mt-7 border-t border-[#E8DDE8] pt-6 text-center">

                            <p className="text-sm text-[#514653]">
                                Já possui uma conta?
                            </p>

                            <Link
                                to={slug ? `/${slug}/login` : "/login"}
                                className="mt-2 inline-flex items-center font-semibold text-[#5CA2D5] transition hover:text-[#4389BC] hover:underline"
                            >
                                Faça login
                            </Link>
                        </div>

                        <p className="mt-6 text-center text-xs text-gray-400">
                            CasaPet104 · Hospedagem com amor
                        </p>

                    </AuthCard>
                </div>
            </div>
        </div>
    );
}