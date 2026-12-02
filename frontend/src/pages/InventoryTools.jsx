
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/InventoryTools.scss";

const createReceiptRow = () => ({
  itemId: "",
  locationId: "",
  quantity: "",
  reason: "",
});

const InventoryTools = () => {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";

  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [pageError, setPageError] = useState("");

  const [csvFile, setCsvFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const [receiptRows, setReceiptRows] = useState([createReceiptRow()]);
  const [submittingReceipts, setSubmittingReceipts] = useState(false);
  const [receiptResult, setReceiptResult] = useState(null);

  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  useEffect(() => {
    const loadOptions = async () => {
      try {
        setLoadingOptions(true);
        setPageError("");

        const [itemsResponse, locationsResponse] = await Promise.all([
          api.get("/items", {
            params: {
              page: 1,
              limit: 100,
              archived: "false",
            },
          }),
          api.get("/locations"),
        ]);

        setItems(itemsResponse.data.data || []);
        setLocations(locationsResponse.data.data || []);
      } catch (error) {
        setPageError(
          error.response?.data?.message ||
          "Unable to load items and locations."
        );
      } finally {
        setLoadingOptions(false);
      }
    };

    loadOptions();
  }, []);

  const handleImport = async (event) => {
    event.preventDefault();

    if (!csvFile) {
      setPageError("Please choose a CSV file first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", csvFile);

    try {
      setImporting(true);
      setPageError("");
      setImportResult(null);

      const response = await api.post(
        "/inventory-tools/items/import",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setImportResult(response.data.data);
      setCsvFile(null);

      const fileInput = document.getElementById("inventory-csv-file");
      if (fileInput) fileInput.value = "";
    } catch (error) {
      setPageError(
        error.response?.data?.message || "Unable to import CSV file."
      );
    } finally {
      setImporting(false);
    }
  };

  const updateReceiptRow = (index, field, value) => {
    setReceiptRows((previous) =>
      previous.map((row, rowIndex) =>
        rowIndex === index
          ? { ...row, [field]: value }
          : row
      )
    );
  };

  const addReceiptRow = () => {
    if (receiptRows.length >= 500) return;

    setReceiptRows((previous) => [
      ...previous,
      createReceiptRow(),
    ]);
  };

  const removeReceiptRow = (index) => {
    setReceiptRows((previous) =>
      previous.length === 1
        ? previous
        : previous.filter((_, rowIndex) => rowIndex !== index)
    );
  };

  const handleBulkReceipts = async (event) => {
    event.preventDefault();
    setPageError("");
    setReceiptResult(null);

    const invalidRow = receiptRows.findIndex(
      (row) =>
        !row.itemId ||
        !row.locationId ||
        !row.quantity ||
        Number(row.quantity) <= 0
    );

    if (invalidRow !== -1) {
      setPageError(
        `Please select an item, location, and positive quantity in receipt row ${invalidRow + 1}.`
      );
      return;
    }

    try {
      setSubmittingReceipts(true);

      const payload = {
        rows: receiptRows.map((row) => ({
          itemId: Number(row.itemId),
          locationId: Number(row.locationId),
          quantity: String(row.quantity).trim(),
          reason: row.reason.trim(),
        })),
      };

      const response = await api.post(
        "/inventory-tools/receipts/bulk",
        payload
      );

      setReceiptResult(response.data.data);
      setReceiptRows([createReceiptRow()]);
    } catch (error) {
      setPageError(
        error.response?.data?.message ||
        "Unable to process bulk receipts."
      );
    } finally {
      setSubmittingReceipts(false);
    }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      setPageError("");
      setExportMessage("");

      const response = await api.get(
        "/inventory-tools/stock/export",
        { responseType: "blob" }
      );

      const blob = new Blob(
        [response.data],
        { type: "text/csv;charset=utf-8;" }
      );

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = "inventory-stock-export.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(downloadUrl);

      setExportMessage("Stock export downloaded successfully.");
    } catch (error) {
      setPageError(
        error.response?.data?.message || "Unable to export stock."
      );
    } finally {
      setExporting(false);
    }
  };

  const downloadTemplate = () => {
    const csvContent = [
      "sku,name,description,unitOfMeasure,reorderLevel,categoryName",
      "ITEM-001,Wireless Mouse,Wireless office mouse,PCS,5,Electronics",
      "ITEM-002,Office Chair,Ergonomic office chair,PCS,3,Furniture",
    ].join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = "inventory-items-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(downloadUrl);
  };

  const formatQuantity = (value) => {
    const quantity = Number(value ?? 0);
    return Number.isFinite(quantity) ? quantity.toFixed(3) : "0.000";
  };

  return (
    <div className="page-container inventory-tools-page">
      <div className="page-heading">
        <div>
          <h1>Inventory Tools</h1>
          <p>Import items, record multiple receipts, and export stock.</p>
        </div>
      </div>

      {pageError && (
        <div className="alert alert-error">{pageError}</div>
      )}

      {loadingOptions ? (
        <div className="content-card">
          <p className="loading-text">
            Loading items and locations...
          </p>
        </div>
      ) : (
        <>
          {isManager && (
            <section className="content-card inventory-tool-card">
              <div className="inventory-tool-heading">
                <div>
                  <span className="inventory-tool-number">01</span>
                  <h2>CSV Item Import</h2>
                  <p>
                    Import multiple inventory items from a CSV file.
                    Each row is processed independently.
                  </p>
                </div>
                <span className="inventory-manager-label">Manager</span>
              </div>

              <div className="inventory-template-row">
                <div>
                  <strong>Need a CSV format?</strong>
                  <p>Download the template before preparing your file.</p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={downloadTemplate}
                >
                  Download Template
                </button>
              </div>

              <form className="inventory-upload-form" onSubmit={handleImport}>
                <div className="inventory-file-field">
                  <label htmlFor="inventory-csv-file">
                    Select CSV file
                  </label>
                  <input
                    id="inventory-csv-file"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(event) => {
                      setCsvFile(event.target.files?.[0] || null);
                      setImportResult(null);
                    }}
                  />
                  <small>Maximum 2 MB and 500 data rows.</small>
                </div>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={importing || !csvFile}
                >
                  {importing ? "Importing..." : "Import Items"}
                </button>
              </form>

              {importResult && (
                <div className="inventory-results">
                  <h3>Import Results</h3>

                  <div className="inventory-result-summary">
                    <div>
                      <strong>{importResult.totalRows}</strong>
                      <span>Total rows</span>
                    </div>
                    <div>
                      <strong>{importResult.imported}</strong>
                      <span>Imported</span>
                    </div>
                    <div>
                      <strong>{importResult.failed}</strong>
                      <span>Failed</span>
                    </div>
                  </div>

                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>CSV Row</th>
                          <th>SKU</th>
                          <th>Result</th>
                          <th>Message</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importResult.results.map((result, index) => (
                          <tr key={`${result.row}-${index}`}>
                            <td>{result.row}</td>
                            <td>{result.sku || "—"}</td>
                            <td>
                              <span
                                className={
                                  result.success
                                    ? "inventory-result-status success"
                                    : "inventory-result-status failed"
                                }
                              >
                                {result.success ? "Imported" : "Failed"}
                              </span>
                            </td>
                            <td>{result.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="content-card inventory-tool-card">
            <div className="inventory-tool-heading">
              <div>
                <span className="inventory-tool-number">
                  {isManager ? "02" : "01"}
                </span>
                <h2>Bulk Stock Receipts</h2>
                <p>
                  Record receipts for multiple items and locations
                  in one submission.
                </p>
              </div>
            </div>

            {items.length === 0 || locations.length === 0 ? (
              <div className="inventory-empty">
                {items.length === 0
                  ? "No active items are available for receipts."
                  : "No locations are available to this account."}
              </div>
            ) : (
              <form onSubmit={handleBulkReceipts}>
                <div className="inventory-receipt-rows">
                  {receiptRows.map((row, index) => (
                    <div
                      className="inventory-receipt-row"
                      key={index}
                    >
                      <div className="inventory-row-heading">
                        <strong>Receipt Row {index + 1}</strong>
                        <button
                          type="button"
                          className="inventory-remove-row"
                          onClick={() => removeReceiptRow(index)}
                          disabled={receiptRows.length === 1}
                        >
                          Remove
                        </button>
                      </div>

                      <div className="inventory-receipt-grid">
                        <div className="inventory-field">
                          <label htmlFor={`receipt-item-${index}`}>
                            Item *
                          </label>
                          <select
                            id={`receipt-item-${index}`}
                            value={row.itemId}
                            onChange={(event) =>
                              updateReceiptRow(
                                index,
                                "itemId",
                                event.target.value
                              )
                            }
                            required
                          >
                            <option value="">Select item</option>
                            {items.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.sku} — {item.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="inventory-field">
                          <label htmlFor={`receipt-location-${index}`}>
                            Location *
                          </label>
                          <select
                            id={`receipt-location-${index}`}
                            value={row.locationId}
                            onChange={(event) =>
                              updateReceiptRow(
                                index,
                                "locationId",
                                event.target.value
                              )
                            }
                            required
                          >
                            <option value="">Select location</option>
                            {locations.map((location) => (
                              <option
                                key={location.id}
                                value={location.id}
                              >
                                {location.name} ({location.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="inventory-field">
                          <label htmlFor={`receipt-quantity-${index}`}>
                            Quantity *
                          </label>
                          <input
                            id={`receipt-quantity-${index}`}
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={row.quantity}
                            onChange={(event) =>
                              updateReceiptRow(
                                index,
                                "quantity",
                                event.target.value
                              )
                            }
                            placeholder="e.g. 10"
                            required
                          />
                        </div>

                        <div className="inventory-field">
                          <label htmlFor={`receipt-reason-${index}`}>
                            Reason
                          </label>
                          <input
                            id={`receipt-reason-${index}`}
                            type="text"
                            maxLength={1000}
                            value={row.reason}
                            onChange={(event) =>
                              updateReceiptRow(
                                index,
                                "reason",
                                event.target.value
                              )
                            }
                            placeholder="Optional receipt note"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="inventory-receipt-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={addReceiptRow}
                    disabled={receiptRows.length >= 500}
                  >
                    + Add Another Row
                  </button>

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={submittingReceipts}
                  >
                    {submittingReceipts
                      ? "Processing..."
                      : "Submit Bulk Receipts"}
                  </button>
                </div>
              </form>
            )}

            {receiptResult && (
              <div className="inventory-results">
                <h3>Bulk Receipt Results</h3>

                <div className="inventory-result-summary">
                  <div>
                    <strong>{receiptResult.totalRows}</strong>
                    <span>Total rows</span>
                  </div>
                  <div>
                    <strong>{receiptResult.successful}</strong>
                    <span>Successful</span>
                  </div>
                  <div>
                    <strong>{receiptResult.failed}</strong>
                    <span>Failed</span>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Item ID</th>
                        <th>Movement ID</th>
                        <th>Result</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receiptResult.results.map((result, index) => (
                        <tr key={`${result.row}-${index}`}>
                          <td>{result.row}</td>
                          <td>{result.itemId ?? "—"}</td>
                          <td>{result.movementId ?? "—"}</td>
                          <td>
                            <span
                              className={
                                result.success
                                  ? "inventory-result-status success"
                                  : "inventory-result-status failed"
                              }
                            >
                              {result.success ? "Success" : "Failed"}
                            </span>
                          </td>
                          <td>{result.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section className="content-card inventory-tool-card">
            <div className="inventory-tool-heading">
              <div>
                <span className="inventory-tool-number">
                  {isManager ? "03" : "02"}
                </span>
                <h2>Stock Export</h2>
                <p>
                  Download current stock quantities for active items
                  at the locations available to your account.
                </p>
              </div>
            </div>

            <div className="inventory-export-row">
              <div>
                <strong>Inventory stock CSV</strong>
                <p>
                  Includes SKU, item, category, location, on-hand
                  quantity, and reorder level.
                </p>
                <small>
                  {isManager
                    ? "Manager export includes all active locations."
                    : "Staff export includes assigned locations only."}
                </small>
              </div>

              <button
                type="button"
                className="primary-button"
                onClick={handleExport}
                disabled={exporting}
              >
                {exporting ? "Preparing..." : "Download Stock CSV"}
              </button>
            </div>

            {exportMessage && (
              <div className="alert alert-success">
                {exportMessage}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default InventoryTools;
