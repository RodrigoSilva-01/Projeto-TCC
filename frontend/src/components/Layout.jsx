import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";

export default function Layout() {
  return (
    <div className="min-h-screen">
      <Sidebar />

      <main className="min-h-screen pt-16 md:ml-64 md:pt-0">
        <Outlet />
      </main>
    </div>
  );
}
