
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Dashboard = () => {
  const { user } = useAuth();

  return (
    <div className="page-container">
      <div className="page-heading">
        <div>
          <h1>Welcome, {user?.name}!</h1>
          <p>Manage your inventory from one place.</p>
        </div>
      </div>

      <div className="welcome-panel">
        <h2>StockFlow Inventory System</h2>
        <p>
          Your inventory management workspace is ready.
          Use the sections below to manage categories and items.
        </p>

        <div className="quick-links">
          <Link to="/categories" className="quick-link">
            <span className="quick-icon">▦</span>
            <div>
              <h3>Categories</h3>
              <p>View and manage item categories.</p>
            </div>
          </Link>

          <Link to="/items" className="quick-link">
            <span className="quick-icon">□</span>
            <div>
              <h3>Items</h3>
              <p>View and manage inventory items.</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
