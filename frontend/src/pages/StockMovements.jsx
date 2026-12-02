
import { useEffect, useState } from "react";
import api from "../services/api";
import "../styles/StockMovements.scss";

const movementTypes = [
  { value: "RECEIPT", label: "Receipt" },
  { value: "ISSUE", label: "Issue" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "ADJUSTMENT", label: "Adjustment" },
];

const StockMovements = () => {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const isManager = user?.role === "MANAGER";

  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState("");

  const [movementType, setMovementType] = useState("RECEIPT");
  const [locationId, setLocationId] = useState("");
  const [sourceLocationId, setSourceLocationId] = useState("");
  const [destinationLocationId, setDestinationLocationId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [adjustmentDirection, setAdjustmentDirection] = useState("INCREASE");
  const [reason, setReason] = useState("");

  const [stock, setStock] = useState(null);
  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        setError("");

        const [itemsResponse, locationsResponse] = await Promise.all([
          api.get("/items"),
          api.get("/locations"),
        ]);

        const fetchedItems = itemsResponse.data.data || [];
        const fetchedLocations = locationsResponse.data.data || [];

        setItems(fetchedItems);
        setLocations(fetchedLocations);

        if (fetchedItems.length > 0) {
          setSelectedItemId(String(fetchedItems[0].id));
        }

        if (fetchedLocations.length > 0) {
          setLocationId(String(fetchedLocations[0].id));
          setSourceLocationId(String(fetchedLocations[0].id));
          setDestinationLocationId(
            String(fetchedLocations[1]?.id || fetchedLocations[0].id)
          );
        }
      } catch (err) {
        setError(
          err.response?.data?.message || "Could not load inventory data."
        );
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, []);

  const loadItemDetails = async () => {
    if (!selectedItemId) {
      setStock(null);
      setHistory([]);
      return;
    }

    try {
      setDetailsLoading(true);
      setError("");

      const [stockResponse, historyResponse] = await Promise.all([
        api.get(`/movements/stock/${selectedItemId}`),
        api.get(`/movements/item/${selectedItemId}`),
      ]);

      setStock(stockResponse.data.data);
      setHistory(historyResponse.data.data || []);
    } catch (err) {
      setStock(null);
      setHistory([]);
      setError(
        err.response?.data?.message || "Could not load stock information."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  useEffect(() => {
    loadItemDetails();
  }, [selectedItemId]);

  const resetForm = () => {
    setQuantity("");
    setReason("");
    setAdjustmentDirection("INCREASE");
  };

  const handleMovementSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedItemId) {
      setError("Please select an item.");
      return;
    }

    const commonPayload = {
      itemId: Number(selectedItemId),
      quantity,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    };

    let endpoint = "";
    let payload = {};

    if (movementType === "RECEIPT") {
      endpoint = "/movements/receipt";
      payload = {
        ...commonPayload,
        locationId: Number(locationId),
      };
    } else if (movementType === "ISSUE") {
      endpoint = "/movements/issue";
      payload = {
        ...commonPayload,
        locationId: Number(locationId),
      };
    } else if (movementType === "TRANSFER") {
      endpoint = "/movements/transfer";
      payload = {
        ...commonPayload,
        sourceLocationId: Number(sourceLocationId),
        destinationLocationId: Number(destinationLocationId),
      };
    } else if (movementType === "ADJUSTMENT") {
      endpoint = "/movements/adjustment";
      payload = {
        ...commonPayload,
        locationId: Number(locationId),
        adjustmentDirection,
        reason: reason.trim(),
      };
    }

    try {
      setSubmitting(true);

      const response = await api.post(endpoint, payload);

      setSuccess(
        response.data.message || "Stock movement recorded successfully."
      );

      resetForm();
      await loadItemDetails();
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not record the stock movement."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getMovementLocation = (movement) => {
    if (movement.movementType === "TRANSFER") {
      const source = movement.sourceLocation?.name || "Restricted location";
      const destination =
        movement.destinationLocation?.name || "Restricted location";

      return `${source} → ${destination}`;
    }

    return movement.location?.name || "—";
  };

  if (loading) {
    return <p className="loading-text">Loading stock movement management...</p>;
  }

  return (
    <div className="page-container movement-page">
      <div className="page-heading">
        <div>
          <h1>Stock Movements</h1>
          <p>Receive, issue, transfer and track inventory stock.</p>
        </div>
      </div>

      {error && <div className="alert error-alert">{error}</div>}
      {success && <div className="alert success-alert">{success}</div>}

      <section className="content-card movement-item-selector">
        <div className="movement-section-heading">
          <div>
            <h2>Select Item</h2>
            <p>Choose an item to view its stock and movement history.</p>
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="movement-item">Inventory item</label>
          <select
            id="movement-item"
            value={selectedItemId}
            onChange={(event) => {
              setSelectedItemId(event.target.value);
              setError("");
              setSuccess("");
            }}
          >
            {items.length === 0 && <option value="">No active items found</option>}
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} — {item.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {selectedItemId && (
        <>
          <section className="content-card">
            <div className="movement-section-heading">
              <div>
                <h2>Current Stock</h2>
                <p>Stock quantities are calculated from the movement ledger.</p>
              </div>
              {stock && (
                <div className="movement-total">
                  <span>Total stock</span>
                  <strong>{stock.totalQuantity}</strong>
                </div>
              )}
            </div>

            {detailsLoading ? (
              <p className="loading-text">Refreshing stock information...</p>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Location</th>
                      <th>Location Code</th>
                      <th>Available Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock?.locations?.length > 0 ? (
                      stock.locations.map((entry) => (
                        <tr key={entry.location.id}>
                          <td>{entry.location.name}</td>
                          <td>{entry.location.code}</td>
                          <td>
                            <strong>{entry.quantity}</strong>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="3">No stock locations available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="content-card">
            <div className="movement-section-heading">
              <div>
                <h2>Record Stock Movement</h2>
                <p>
                  {isManager
                    ? "Managers can perform all movement operations."
                    : "You can perform movements at your assigned locations."}
                </p>
              </div>
            </div>

            <div className="movement-tabs">
              {movementTypes
                .filter((type) => isManager || type.value !== "ADJUSTMENT")
                .map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    className={
                      movementType === type.value ? "active" : ""
                    }
                    onClick={() => {
                      setMovementType(type.value);
                      setError("");
                      setSuccess("");
                    }}
                  >
                    {type.label}
                  </button>
                ))}
            </div>

            <form className="movement-form" onSubmit={handleMovementSubmit}>
              {movementType === "TRANSFER" ? (
                <div className="movement-form-grid">
                  <div className="form-field">
                    <label htmlFor="source-location">Source location</label>
                    <select
                      id="source-location"
                      value={sourceLocationId}
                      onChange={(event) =>
                        setSourceLocationId(event.target.value)
                      }
                      required
                    >
                      <option value="">Select source</option>
                      {locations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="destination-location">
                      Destination location
                    </label>
                    <select
                      id="destination-location"
                      value={destinationLocationId}
                      onChange={(event) =>
                        setDestinationLocationId(event.target.value)
                      }
                      required
                    >
                      <option value="">Select destination</option>
                      {locations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="form-field">
                  <label htmlFor="movement-location">Location</label>
                  <select
                    id="movement-location"
                    value={locationId}
                    onChange={(event) => setLocationId(event.target.value)}
                    required
                  >
                    <option value="">Select location</option>
                    {locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {movementType === "ADJUSTMENT" && (
                <div className="form-field">
                  <label htmlFor="adjustment-direction">
                    Adjustment direction
                  </label>
                  <select
                    id="adjustment-direction"
                    value={adjustmentDirection}
                    onChange={(event) =>
                      setAdjustmentDirection(event.target.value)
                    }
                  >
                    <option value="INCREASE">Increase stock</option>
                    <option value="DECREASE">Decrease stock</option>
                  </select>
                </div>
              )}

              <div className="form-field">
                <label htmlFor="movement-quantity">Quantity</label>
                <input
                  id="movement-quantity"
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  placeholder="Enter quantity"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="movement-reason">
                  Reason {movementType === "ADJUSTMENT" ? "(required)" : "(optional)"}
                </label>
                <textarea
                  id="movement-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Add a note or reason for this movement"
                  rows="3"
                  required={movementType === "ADJUSTMENT"}
                />
              </div>

              <button
                className="primary-button"
                type="submit"
                disabled={
                  submitting ||
                  !selectedItemId ||
                  locations.length === 0 ||
                  (movementType === "TRANSFER" && locations.length < 2)
                }
              >
                {submitting ? "Saving..." : `Record ${movementType.toLowerCase()}`}
              </button>

              {movementType === "TRANSFER" && locations.length < 2 && (
                <p className="movement-help">
                  A transfer requires access to at least two locations.
                </p>
              )}
            </form>
          </section>

          <section className="content-card">
            <div className="movement-section-heading">
              <div>
                <h2>Movement History</h2>
                <p>Recorded stock transactions for this item.</p>
              </div>
              <span className="movement-count">
                {history.length} record{history.length === 1 ? "" : "s"}
              </span>
            </div>

            {detailsLoading ? (
              <p className="loading-text">Loading movement history...</p>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Quantity</th>
                      <th>Location / Route</th>
                      <th>Reason</th>
                      <th>Recorded By</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.length > 0 ? (
                      history.map((movement) => (
                        <tr key={movement.id}>
                          <td>
                            <span
                              className={`movement-type movement-${movement.movementType.toLowerCase()}`}
                            >
                              {movement.movementType}
                              {movement.movementType === "ADJUSTMENT" &&
                                movement.adjustmentDirection &&
                                ` (${movement.adjustmentDirection})`}
                            </span>
                          </td>
                          <td>{movement.quantity}</td>
                          <td>{getMovementLocation(movement)}</td>
                          <td>{movement.reason || "—"}</td>
                          <td>{movement.recordedBy?.name || "—"}</td>
                          <td>
                            {movement.createdAt
                              ? new Date(movement.createdAt).toLocaleString()
                              : "—"}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6">No movement history for this item.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {items.length === 0 && (
        <section className="content-card">
          <p>No active items are available. Create an item before recording stock movements.</p>
        </section>
      )}
    </div>
  );
};

export default StockMovements;
