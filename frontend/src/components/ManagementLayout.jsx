
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/Management.scss";

const ManagementLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="management-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>Stock<span>Flow</span></h2>
          <p>Inventory Control</p>
        </div>

        <div className="sidebar-user">
          <div className="user-avatar">
            {user?.name?.charAt(0).toUpperCase()}
          </div>

          <div>
            <strong>{user?.name}</strong>
            <small>{user?.role}</small>
          </div>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/dashboard">Overview</NavLink>
          <NavLink to="/categories">Categories</NavLink>
          <NavLink to="/items">Items</NavLink>
          <NavLink to="/locations">Locations</NavLink>
          <NavLink to="/movements">Stock Movements</NavLink>
          <NavLink to="/inventory-tools">Inventory Tools</NavLink>
        </nav>

        <button className="logout-button" onClick={handleLogout}>
          Logout
        </button>
      </aside>

      <main className="management-main">
        <header className="topbar">
          <div>
            <span>Inventory Management</span>
            <p>Manage your stock efficiently</p>
          </div>

          <div className="topbar-role">{user?.role}</div>
        </header>

        <section className="page-content">
          <Outlet />
        </section>
      </main>
    </div>
  );
};

export default ManagementLayout;
