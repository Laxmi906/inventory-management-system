
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/Items.scss";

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
  const [locations, setLocations] = useState([]);

  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Inventory filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");

  // Pagination
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Debounce search to avoid sending a request for every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);

      const params = {
        search: debouncedSearch || undefined,
        categoryId: categoryId || undefined,
        locationId: locationId || undefined,
        lowStock: lowStock ? "true" : undefined,
        archived: isManager && showArchived ? "all" : "false",
        sortBy,
        sortOrder,
        page,
        limit: 10,
      };

      const response = await api.get("/items", { params });

      setItems(response.data.data || []);
      setPagination(
        response.data.pagination || {
          total: response.data.count || 0,
          page: 1,
          limit: 10,
          totalPages: 1,
        }
      );

      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to fetch items."
      );
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    categoryId,
    locationId,
    lowStock,
    isManager,
    showArchived,
    sortBy,
    sortOrder,
    page,
  ]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const fetchCategories = async () => {
    try {
      const response = await api.get("/categories");
      setCategories(response.data.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to fetch categories."
      );
    }
  };

  const fetchLocations = async () => {
    try {
      const response = await api.get("/locations");
      setLocations(response.data.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to fetch locations."
      );
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchLocations();
  }, []);

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryId("");
    setLocationId("");
    setLowStock(false);
    setSortBy("name");
    setSortOrder("asc");
    setShowArchived(false);
    setPage(1);
  };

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
      setPage(1);

      // Fetch the updated list after the form operation.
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

  const formatQuantity = (value) => {
    const quantity = Number(value ?? 0);
    return Number.isFinite(quantity) ? quantity.toFixed(3) : "0.000";
  };

  const changePage = (nextPage) => {
    if (
      nextPage < 1 ||
      nextPage > pagination.totalPages ||
      nextPage === page
    ) {
      return;
    }

    setPage(nextPage);
  };

  return (
    <div className="page-container items-page">
      <div className="page-heading">
        <div>
          <h1>Items</h1>
          <p>Search, filter, and manage your inventory.</p>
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

      <div className="content-card items-filter-card">
        <div className="items-filter-heading">
          <div>
            <h2>Inventory Filters</h2>
            <p>Find items using the available filters.</p>
          </div>

          <button
            type="button"
            className="items-reset-button"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        </div>

        <div className="items-filter-grid">
          <div className="items-filter-field search-field">
            <label htmlFor="item-search">Search</label>
            <input
              id="item-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by item name or SKU..."
            />
          </div>

          <div className="items-filter-field">
            <label htmlFor="item-category">Category</label>
            <select
              id="item-category"
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="items-filter-field">
            <label htmlFor="item-location">Location</label>
            <select
              id="item-location"
              value={locationId}
              onChange={(event) => {
                setLocationId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All locations</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>

          <div className="items-filter-field">
            <label htmlFor="item-sort">Sort by</label>
            <select
              id="item-sort"
              value={sortBy}
              onChange={(event) => {
                setSortBy(event.target.value);
                setPage(1);
              }}
            >
              <option value="name">Item name</option>
              <option value="onHand">On-hand quantity</option>
              <option value="reorderLevel">Reorder level</option>
            </select>
          </div>

          <div className="items-filter-field">
            <label htmlFor="item-sort-order">Sort order</label>
            <select
              id="item-sort-order"
              value={sortOrder}
              onChange={(event) => {
                setSortOrder(event.target.value);
                setPage(1);
              }}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
        </div>

        <div className="items-filter-options">
          <label className="items-checkbox">
            <input
              type="checkbox"
              checked={lowStock}
              onChange={(event) => {
                setLowStock(event.target.checked);
                setPage(1);
              }}
            />
            <span>Show items at or below reorder level</span>
          </label>

          {isManager && (
            <label className="items-checkbox">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(event) => {
                  setShowArchived(event.target.checked);
                  setPage(1);
                }}
              />
              <span>Include archived items</span>
            </label>
          )}
        </div>
      </div>

      <div className="content-card">
        <div className="items-table-heading">
          <div>
            <h2>
              {showArchived ? "All Items" : "Active Items"}
            </h2>
            <p>
              {pagination.total} item
              {pagination.total === 1 ? "" : "s"} found
            </p>
          </div>
        </div>

        {loading ? (
          <p className="loading-text">Loading items...</p>
        ) : items.length === 0 ? (
          <div className="items-empty-state">
            <h3>No items found</h3>
            <p>Try changing your search or filter criteria.</p>
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table items-data-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th>Unit</th>
                    <th>On Hand</th>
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

                      <td>{item.category?.name || item.categoryName || "—"}</td>
                      <td>{item.unitOfMeasure}</td>

                      <td>
                        <span className="items-quantity">
                          {formatQuantity(item.onHandQuantity)}
                        </span>
                      </td>

                      <td>{formatQuantity(item.reorderLevel)}</td>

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

            <div className="items-pagination">
              <span>
                Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
              </span>

              <div className="items-pagination-actions">
                <button
                  type="button"
                  onClick={() => changePage(page - 1)}
                  disabled={page <= 1 || loading}
                >
                  Previous
                </button>

                <button
                  type="button"
                  onClick={() => changePage(page + 1)}
                  disabled={page >= pagination.totalPages || loading}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Items;
