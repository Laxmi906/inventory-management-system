
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/Dashboard.scss";

const formatQuantity = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

const SummaryCard = ({ title, value, description, symbol }) => (
  <div className="dashboard-summary-card">
    <div className="summary-card-top">
      <span>{title}</span>
      <span className="summary-symbol">{symbol}</span>
    </div>
    <strong>{value}</strong>
    <p>{description}</p>
  </div>
);

const StockBarChart = ({ title, data, nameKey, valueKey, emptyMessage }) => {
  const maximum = Math.max(
    ...data.map((entry) => Number(entry[valueKey] || 0)),
    0
  );

  return (
    <section className="dashboard-panel">
      <div className="dashboard-panel-heading">
        <h2>{title}</h2>
      </div>

      {data.length === 0 ? (
        <p className="dashboard-empty">{emptyMessage}</p>
      ) : (
        <div className="stock-bar-list">
          {data.map((entry) => {
            const value = Number(entry[valueKey] || 0);
            const width =
              maximum > 0 ? Math.max((value / maximum) * 100, value > 0 ? 2 : 0) : 0;

            return (
              <div className="stock-bar-row" key={entry[nameKey]}>
                <div className="stock-bar-label">
                  <span>{entry[nameKey]}</span>
                  <strong>{formatQuantity(value)}</strong>
                </div>
                <div className="stock-bar-track">
                  <div
                    className="stock-bar-fill"
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

const WeeklyChart = ({ data }) => {
  const maximum = Math.max(
    ...data.flatMap((week) => [
      Number(week.receipts || 0),
      Number(week.issues || 0),
    ]),
    0
  );

  return (
    <section className="dashboard-panel weekly-panel">
      <div className="dashboard-panel-heading">
        <div>
          <h2>Receipts & Issues</h2>
          <p>Movement quantities over the last 8 weeks</p>
        </div>

        <div className="chart-legend">
          <span><i className="legend-receipt" /> Receipts</span>
          <span><i className="legend-issue" /> Issues</span>
        </div>
      </div>

      {data.length === 0 ? (
        <p className="dashboard-empty">No weekly movement data available.</p>
      ) : (
        <div className="weekly-chart">
          {data.map((week) => {
            const receiptHeight =
              maximum > 0
                ? (Number(week.receipts) / maximum) * 100
                : 0;

            const issueHeight =
              maximum > 0
                ? (Number(week.issues) / maximum) * 100
                : 0;

            return (
              <div className="weekly-chart-column" key={week.week}>
                <div className="weekly-bars">
                  <div
                    className="weekly-bar receipt-bar"
                    style={{ height: `${receiptHeight}%` }}
                    title={`Receipts: ${formatQuantity(week.receipts)}`}
                  />
                  <div
                    className="weekly-bar issue-bar"
                    style={{ height: `${issueHeight}%` }}
                    title={`Issues: ${formatQuantity(week.issues)}`}
                  />
                </div>
                <span className="weekly-label">{week.weekLabel}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

const Dashboard = () => {
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/dashboard");
      setDashboard(response.data.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load dashboard. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-loading">Loading dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-error">
          <p>{error}</p>
          <button onClick={fetchDashboard}>Try Again</button>
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return null;
  }

  const { summary, stockByCategory, stockByLocation, weeklyMovements, lowStockItemList } =
    dashboard;

  return (
    <div className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">INVENTORY OVERVIEW</p>
          <h1>Welcome, {user?.name}!</h1>
          <p className="dashboard-subtitle">
            Here's what's happening with your inventory.
          </p>
        </div>

        <button className="dashboard-refresh" onClick={fetchDashboard}>
          ↻ Refresh
        </button>
      </div>

      <div className="dashboard-summary-grid">
        <SummaryCard
          title="Active Items"
          value={summary.activeItems}
          description="Items in your catalogue"
          symbol="▦"
        />
        <SummaryCard
          title="Low Stock Items"
          value={summary.lowStockItems}
          description="At or below reorder level"
          symbol="!"
        />
        <SummaryCard
          title="Movements Today"
          value={summary.movementsToday}
          description="Recorded stock movements"
          symbol="↕"
        />
        <SummaryCard
          title="Items Moved This Week"
          value={summary.itemsMovedThisWeek}
          description="Distinct items with movement"
          symbol="□"
        />
      </div>

      <div className="dashboard-chart-grid">
        <StockBarChart
          title="Stock by Category"
          data={stockByCategory}
          nameKey="categoryName"
          valueKey="quantity"
          emptyMessage="No category stock data available."
        />

        <StockBarChart
          title="Stock by Location"
          data={stockByLocation}
          nameKey="locationName"
          valueKey="quantity"
          emptyMessage="No assigned active locations available."
        />
      </div>

      <WeeklyChart data={weeklyMovements} />

      <section className="dashboard-panel low-stock-panel">
        <div className="dashboard-panel-heading">
          <div>
            <h2>Low Stock Items</h2>
            <p>Items that need attention or replenishment</p>
          </div>

          <Link to="/items" className="dashboard-view-all">
            View all items →
          </Link>
        </div>

        {lowStockItemList.length === 0 ? (
          <p className="dashboard-empty">
            Great! No items are currently at or below their reorder level.
          </p>
        ) : (
          <div className="dashboard-table-wrapper">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>On Hand</th>
                  <th>Reorder Level</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {lowStockItemList.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link to={`/items/${item.id}`} className="dashboard-item-link">
                        {item.name}
                      </Link>
                    </td>
                    <td>{item.sku}</td>
                    <td>{item.categoryName}</td>
                    <td>{formatQuantity(item.onHandQuantity)}</td>
                    <td>{formatQuantity(item.reorderLevel)}</td>
                    <td>
                      <span className="low-stock-status">Low Stock</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default Dashboard;
