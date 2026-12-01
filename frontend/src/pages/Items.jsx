
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const initialForm = {
  sku: "",
  name: "",
  description: "",
  unitOfMeasure: "Piece",
  reorderLevel: 0,
  categoryId: "",
};

const Items = () => {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchItems = async () => {
    try {
      setLoading(true);

      const response = await api.get(
        showArchived ? "/items?includeArchived=true" : "/items"
      );

      setItems(response.data.data);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to fetch items."
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get("/categories");
      setCategories(response.data.data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to fetch categories."
      );
    }
  };

  useEffect(() => {
    fetchItems();
  }, [showArchived]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(initialForm);
    setError("");
    setMessage("");
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(item.id);

    setForm({
      sku: item.sku,
      name: item.name,
      description: item.description || "",
      unitOfMeasure: item.unitOfMeasure,
      reorderLevel: item.reorderLevel,
      categoryId: String(item.categoryId),
    });

    setError("");
    setMessage("");
    setShowForm(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!form.categoryId) {
      setError("Please select a category.");
      return;
    }

    const itemData = {
      name: form.name.trim(),
      description: form.description.trim(),
      unitOfMeasure: form.unitOfMeasure.trim(),
      reorderLevel: Number(form.reorderLevel),
      categoryId: Number(form.categoryId),
    };

    if (!editingId) {
      itemData.sku = form.sku.trim().toUpperCase();
    }

    try {
      setSaving(true);

      if (editingId) {
        await api.put(`/items/${editingId}`, itemData);
        setMessage("Item updated successfully.");
      } else {
        await api.post("/items", itemData);
        setMessage("Item created successfully.");
      }

      setShowForm(false);
      setForm(initialForm);
      setEditingId(null);

      await fetchItems();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save item."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to archive this item?"
    );

    if (!confirmed) return;

    try {
      await api.patch(`/items/${id}/archive`);
      setMessage("Item archived successfully.");
      await fetchItems();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to archive item."
      );
    }
  };

  const handleRestore = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to restore this item?"
    );

    if (!confirmed) return;

    try {
      await api.patch(`/items/${id}/restore`);
      setMessage("Item restored successfully.");
      await fetchItems();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to restore item."
      );
    }
  };

  return (
    <div className="page-container">
      <div className="page-heading">
        <div>
          <h1>Items</h1>
          <p>Manage your inventory item records.</p>
        </div>

        {isManager && (
          <button
            className="primary-button"
            onClick={openCreateForm}
          >
            + Add Item
          </button>
        )}
      </div>

      {isManager && (
        <div className="filter-bar">
          <label>
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
            />
            Show archived items
          </label>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {showForm && isManager && (
        <div className="content-card">
          <div className="card-heading">
            <h2>{editingId ? "Edit Item" : "Create New Item"}</h2>

            <button
              className="text-button"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>

          <form className="item-form" onSubmit={handleSubmit}>
            {!editingId && (
              <div className="form-field">
                <label>SKU *</label>
                <input
                  name="sku"
                  value={form.sku}
                  onChange={handleChange}
                  placeholder="Example: ELEC-002"
                  maxLength={50}
                  required
                />
              </div>
            )}

            <div className="form-field">
              <label>Item Name *</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter item name"
                maxLength={100}
                required
              />
            </div>

            <div className="form-field">
              <label>Category *</label>
              <select
                name="categoryId"
                value={form.categoryId}
                onChange={handleChange}
                required
              >
                <option value="">Select category</option>

                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Unit of Measure *</label>
              <input
                name="unitOfMeasure"
                value={form.unitOfMeasure}
                onChange={handleChange}
                placeholder="Piece, Kg, Box..."
                maxLength={30}
                required
              />
            </div>

            <div className="form-field">
              <label>Reorder Level *</label>
              <input
                type="number"
                name="reorderLevel"
                value={form.reorderLevel}
                onChange={handleChange}
                min="0"
                step="0.001"
                required
              />
            </div>

            <div className="form-field full-width">
              <label>Description</label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Enter item description"
                maxLength={500}
                rows={3}
              />
            </div>

            <div className="form-actions full-width">
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Item"
                    : "Create Item"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="content-card">
        <h2>{showArchived ? "All Items" : "Active Items"}</h2>

        {loading ? (
          <p className="loading-text">Loading items...</p>
        ) : items.length === 0 ? (
          <p className="empty-state">No items found.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Item Name</th>
                  <th>Category</th>
                  <th>Unit</th>
                  <th>Reorder Level</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.sku}</td>

                    <td>
                      <strong>{item.name}</strong>
                    </td>

                    <td>{item.category?.name || "—"}</td>
                    <td>{item.unitOfMeasure}</td>
                    <td>{String(item.reorderLevel)}</td>

                    <td>
                      <span
                        className={
                          item.isArchived
                            ? "status-pill archived"
                            : "status-pill active"
                        }
                      >
                        {item.isArchived ? "Archived" : "Active"}
                      </span>
                    </td>

                    <td>
                      <div className="action-buttons">
                        <Link
                          to={`/items/${item.id}`}
                          className="table-link"
                        >
                          View
                        </Link>

                        {isManager && !item.isArchived && (
                          <>
                            <button
                              className="table-action"
                              onClick={() => openEditForm(item)}
                            >
                              Edit
                            </button>

                            <button
                              className="table-action danger"
                              onClick={() => handleArchive(item.id)}
                            >
                              Archive
                            </button>
                          </>
                        )}

                        {isManager && item.isArchived && (
                          <button
                            className="table-action"
                            onClick={() => handleRestore(item.id)}
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    </td>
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

export default Items;
