
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const formatHistoryFieldName = (fieldName) => {
  const labels = {
    name: "Item name",
    category: "Category",
    categoryId: "Category",
    reorderLevel: "Reorder level",
  };

  return labels[fieldName] || fieldName;
};


const ItemDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();

  const isManager = user?.role === "MANAGER";

  const [item, setItem] = useState(null);
  const [history, setHistory] = useState([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchDetails = async () => {
    try {
      setLoading(true);

      const [itemResponse, historyResponse] = await Promise.all([
        api.get(`/items/${id}`),
        api.get(`/items/${id}/history`),
      ]);

      setItem(itemResponse.data.data);
      setHistory(historyResponse.data.data);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load item details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const handleAddNote = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!note.trim()) {
      setError("Please enter a note.");
      return;
    }

    try {
      setSaving(true);

      await api.post(`/items/${id}/notes`, {
        note: note.trim(),
      });

      setNote("");
      setMessage("Note added successfully.");

      await fetchDetails();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to add note."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="loading-text">Loading item details...</p>;
  }

  if (error && !item) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error}</div>
        <Link to="/items" className="table-link">Back to Items</Link>
      </div>
    );
  }

  if (!item) return null;

  return (
    <div className="page-container">
      <div className="page-heading">
        <div>
          <Link to="/items" className="back-link">
            ← Back to Items
          </Link>
          <h1>{item.name}</h1>
          <p>Item details and activity timeline.</p>
        </div>

        <span className="count-badge">{item.sku}</span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="content-card">
        <h2>Item Information</h2>

        <div className="details-grid">
          <div>
            <span>SKU</span>
            <strong>{item.sku}</strong>
          </div>

          <div>
            <span>Item Name</span>
            <strong>{item.name}</strong>
          </div>

          <div>
            <span>Category</span>
            <strong>{item.category?.name || "—"}</strong>
          </div>

          <div>
            <span>Unit of Measure</span>
            <strong>{item.unitOfMeasure}</strong>
          </div>

          <div>
            <span>Reorder Level</span>
            <strong>{String(item.reorderLevel)}</strong>
          </div>

          <div>
            <span>Status</span>
            <strong>{item.isArchived ? "Archived" : "Active"}</strong>
          </div>

          <div className="full-width">
            <span>Description</span>
            <strong>{item.description || "No description provided."}</strong>
          </div>
        </div>
      </div>

      {!item.isArchived && (
        <div className="content-card">
          <h2>Add Timeline Note</h2>

          <form onSubmit={handleAddNote}>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Write an observation or note about this item..."
              maxLength={2000}
              rows={4}
              required
            />

            <button
              type="submit"
              disabled={saving}
              className="primary-button note-submit"
            >
              {saving ? "Saving..." : "Add Note"}
            </button>
          </form>
        </div>
      )}

      <div className="content-card">
        <h2>Item Activity Timeline</h2>

        {history.length === 0 ? (
          <p className="empty-state">No activity recorded yet.</p>
        ) : (
          <div className="timeline">
            {history.map((event) => (
              <div className="timeline-entry" key={event.id}>
                <div className="timeline-dot" />

                <div className="timeline-content">
                  <div className="timeline-heading">
                    <strong>
                      {event.eventType.replaceAll("_", " ")}
                    </strong>

                    <small>
                      {new Date(event.createdAt).toLocaleString()}
                    </small>
                  </div>

                  {event.fieldName && (
                    <p>
                      <strong>{formatHistoryFieldName(event.fieldName)}:</strong>{" "}
                      {event.oldValue} → {event.newValue}
                    </p>
                  )}

                  {event.note && <p>{event.note}</p>}

                  {event.actor && (
                    <small>
                      Recorded by {event.actor.name} ({event.actor.email})
                    </small>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ItemDetails;
