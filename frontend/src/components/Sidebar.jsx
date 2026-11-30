
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  House,
  PawPrint,
  CalendarCheck,
  Clock4,
  LogOut,
  User,
  LayoutDashboard,
  Menu,
  X,
} from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import { logoutUsuario } from "../services/authService";

export default function Sidebar() {
  const navigate = useNavigate();
  const { ehEquipe, ehAdministrador } = useAuth();

  const [menuAberto, setMenuAberto] = useState(false);

  function fecharMenu() {
    setMenuAberto(false);
  }

  async function handleLogout() {
    try {
      await logoutUsuario();
      navigate("/casapet104/login", { replace: true });
    } catch (error) {
      console.error("Erro ao sair:", error);
    }
  }

  const linksCliente = [
    {
      to: "/",
      text: "Home",
      icon: <House size={20} />,
    },
    {
      to: "/pets",
      text: "Pets",
      icon: <PawPrint size={20} />,
    },
    {
      to: "/agendamentos",
      text: "Agendamentos",
      icon: <CalendarCheck size={20} />,
    },
    {
      to: "/historico",
      text: "Histórico",
      icon: <Clock4 size={20} />,
    },
    {
      to: "/perfil",
      text: "Perfil",
      icon: <User size={20} />,
    },
  ];

  const linksEquipe = [
    {
      to: "/admin",
      text: "Dashboard",
      icon: <LayoutDashboard size={20} />,
    },
    {
      to: "/admin/agendamentos",
      text: "Agendamentos",
      icon: <CalendarCheck size={20} />,
    },
  ];

  const links = ehEquipe ? linksEquipe : linksCliente;

  return (
    <>
      {/* Botão para abrir o menu no celular */}
      {!menuAberto && (
        <button
          type="button"
          onClick={() => setMenuAberto(true)}
          aria-label="Abrir menu de navegação"
          aria-expanded={menuAberto}
          className="fixed left-4 top-4 z-60 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8DDE8] bg-white text-[#705570] shadow-md transition-colors hover:bg-[#F5EFF5] md:hidden"
        >
          <Menu size={24} />
        </button>
      )}

      {/* Fundo escurecido no celular */}
      {menuAberto && (
        <button
          type="button"
          onClick={fecharMenu}
          aria-label="Fechar menu"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed left-0 top-0 z-50 h-screen w-64
          transform transition-transform duration-300 ease-in-out
          ${menuAberto ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0
        `}
      >
        <nav className="flex h-full flex-col border-r border-[#E8DDE8] bg-white shadow-lg md:shadow-none">

          {/* Logo e botão fechar */}
          <header className="flex items-center justify-between border-b border-[#E8DDE8] p-3">

            <div className="flex flex-1 justify-center">
              <img
                className="h-24 w-40 object-contain"
                src="/Logo.png"
                alt="Logo CasaPet104"
              />
            </div>

            <button
              type="button"
              onClick={fecharMenu}
              aria-label="Fechar menu de navegação"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#705570] transition-colors hover:bg-[#F5EFF5] md:hidden"
            >
              <X size={23} />
            </button>

          </header>

          {/* Identificação do usuário */}
          <div className="border-b border-[#E8DDE8] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#ac67a6]">
              {ehEquipe ? "Área da equipe" : "Área do tutor"}
            </p>

            {ehAdministrador && (
              <p className="mt-1 text-sm font-medium text-[#ac67a6]">
                Administrador
              </p>
            )}

            {!ehAdministrador && ehEquipe && (
              <p className="mt-1 text-sm font-medium text-[#ac67a6]">
                Funcionário
              </p>
            )}
          </div>

          {/* Navegação */}
          <ul className="flex-1 overflow-y-auto px-2 py-3">
            {links.map((link) => (
              <li key={link.to} className="my-1">
                <NavLink
                  to={link.to}
                  end={link.to === "/" || link.to === "/admin"}
                  onClick={fecharMenu}
                  className={({ isActive }) =>
                    `flex items-center rounded-md px-3 py-4 font-medium transition-colors ${isActive
                      ? "bg-[#F5EFF5] text-[#ac67a6]"
                      : "text-gray-700 hover:bg-[#EFF6FB] hover:text-[#4ca5e6]"
                    }`
                  }
                >
                  {link.icon}

                  <span className="ml-3">
                    {link.text}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Sair */}
          <div className="border-t border-[#E8DDE8] px-2 py-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center rounded-md px-3 py-4 font-medium text-gray-700 transition-colors hover:bg-[#F5EFF5] hover:text-[#ac67a6]"
            >
              <LogOut size={20} />

              <span className="ml-3">
                Sair
              </span>
            </button>
          </div>

        </nav>
      </aside>
    </>
  );
}
