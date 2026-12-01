
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const Categories = () => {
  const { user } = useAuth();

  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isManager = user?.role === "MANAGER";

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await api.get("/categories");
      setCategories(response.data.data);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load categories."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (name.trim().length < 2) {
      setError("Category name must contain at least 2 characters.");
      return;
    }

    try {
      setSaving(true);

      await api.post("/categories", {
        name: name.trim(),
      });

      setName("");
      setMessage("Category created successfully.");

      await fetchCategories();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create category."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-heading">
        <div>
          <h1>Categories</h1>
          <p>Organize your inventory items into categories.</p>
        </div>

        <span className="count-badge">
          {categories.length} Categories
        </span>
      </div>

      {isManager && (
        <div className="content-card">
          <h2>Create Category</h2>

          <form className="inline-form" onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Enter category name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={50}
              required
            />

            <button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Add Category"}
            </button>
          </form>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="content-card">
        <h2>All Categories</h2>

        {loading ? (
          <p className="loading-text">Loading categories...</p>
        ) : categories.length === 0 ? (
          <p className="empty-state">No categories found.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Category Name</th>
                  <th>Total Items</th>
                </tr>
              </thead>

              <tbody>
                {categories.map((category, index) => (
                  <tr key={category.id}>
                    <td>{index + 1}</td>
                    <td><strong>{category.name}</strong></td>
                    <td>{category._count?.items ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Categories;
