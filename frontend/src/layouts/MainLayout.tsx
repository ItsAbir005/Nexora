import { Outlet } from "react-router-dom";
import MainSidebar from "../Sidebar/MainSidebar";
import Navbar from "../components/common/Navbar";
export default function MainLayout() {
  return (
    <div className="nx-app nx-legacy">
      <MainSidebar />
      <div className="nx-main" style={{ height: "100vh", overflow: "auto" }}>
        <Navbar />
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
