
import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/Locations.scss";

const Locations = () => {
  const { user } = useAuth();
  const isManager = user?.role === "MANAGER";

  const [locations, setLocations] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [locationForm, setLocationForm] = useState({
    name: "",
    code: "",
    address: "",
  });

  const [assignmentForm, setAssignmentForm] = useState({
    userId: "",
    locationId: "",
  });

  const [submitting, setSubmitting] = useState(false);

  const getErrorMessage = (err) =>
    err.response?.data?.message || "Something went wrong. Please try again.";

  const fetchLocations = async () => {
    const response = await api.get("/locations");
    setLocations(response.data.data || []);
  };

  const fetchAssignments = async () => {
    if (!isManager) return;

    const response = await api.get("/locations/assignments");
    setAssignments(response.data.data || []);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      await fetchLocations();

      if (isManager) {
        await fetchAssignments();
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLocationChange = (e) => {
    setLocationForm({
      ...locationForm,
      [e.target.name]: e.target.value,
    });
  };

  const handleAssignmentChange = (e) => {
    setAssignmentForm({
      ...assignmentForm,
      [e.target.name]: e.target.value,
    });
  };

  const handleCreateLocation = async (e) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await api.post("/locations", locationForm);

      setLocationForm({ name: "", code: "", address: "" });
      setSuccess("Location created successfully.");

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignStaff = async (e) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await api.post("/locations/assign", {
        userId: Number(assignmentForm.userId),
        locationId: Number(assignmentForm.locationId),
      });

      setAssignmentForm({ userId: "", locationId: "" });
      setSuccess("Staff member assigned successfully.");

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveAssignment = async (userId, locationId) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this staff assignment?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await api.delete("/locations/assign", {
        data: {
          userId,
          locationId,
        },
      });

      setSuccess("Staff assignment removed successfully.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) {
    return <div className="locations-loading">Loading locations...</div>;
  }

  return (
    <div className="locations-page">
      <div className="page-heading">
        <div>
          <h1>Location Management</h1>
          <p>
            {isManager
              ? "Manage warehouse locations and staff assignments."
              : "View the locations assigned to you."}
          </p>
        </div>
      </div>

      {error && <div className="location-message error">{error}</div>}
      {success && <div className="location-message success">{success}</div>}

      <section className="location-section">
        <div className="section-heading">
          <div>
            <h2>Locations</h2>
            <p>{locations.length} location(s) available</p>
          </div>
        </div>

        {locations.length === 0 ? (
          <div className="location-empty">
            No locations are currently available.
          </div>
        ) : (
          <div className="location-grid">
            {locations.map((location) => (
              <div className="location-card" key={location.id}>
                <div className="location-card-top">
                  <span className="location-icon">⌖</span>
                  <span className="location-status">Active</span>
                </div>

                <h3>{location.name}</h3>
                <p className="location-code">{location.code}</p>
                <p className="location-address">
                  {location.address || "No address provided"}
                </p>
                <span className="location-id">Location ID: {location.id}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {isManager && (
        <>
          <section className="location-section">
            <div className="section-heading">
              <div>
                <h2>Create Location</h2>
                <p>Add a new warehouse, store, or stock location.</p>
              </div>
            </div>

            <form className="location-form" onSubmit={handleCreateLocation}>
              <div className="location-form-grid">
                <div className="form-group">
                  <label htmlFor="location-name">Location Name</label>
                  <input
                    id="location-name"
                    name="name"
                    value={locationForm.name}
                    onChange={handleLocationChange}
                    placeholder="e.g. Main Warehouse"
                    required
                    minLength={2}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="location-code">Location Code</label>
                  <input
                    id="location-code"
                    name="code"
                    value={locationForm.code}
                    onChange={handleLocationChange}
                    placeholder="e.g. WH-001"
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label htmlFor="location-address">Address</label>
                  <input
                    id="location-address"
                    name="address"
                    value={locationForm.address}
                    onChange={handleLocationChange}
                    placeholder="Enter location address"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting}>
                {submitting ? "Creating..." : "Create Location"}
              </button>
            </form>
          </section>

          <section className="location-section">
            <div className="section-heading">
              <div>
                <h2>Assign Staff</h2>
                <p>Assign a staff member to a location using their user ID.</p>
              </div>
            </div>

            <form className="location-form" onSubmit={handleAssignStaff}>
              <div className="location-form-grid">
                <div className="form-group">
                  <label htmlFor="staff-user-id">Staff User ID</label>
                  <input
                    id="staff-user-id"
                    type="number"
                    name="userId"
                    min="1"
                    value={assignmentForm.userId}
                    onChange={handleAssignmentChange}
                    placeholder="Enter staff user ID"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="assignment-location">Location</label>
                  <select
                    id="assignment-location"
                    name="locationId"
                    value={assignmentForm.locationId}
                    onChange={handleAssignmentChange}
                    required
                  >
                    <option value="">Select a location</option>
                    {locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name} ({location.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button type="submit" disabled={submitting || locations.length === 0}>
                {submitting ? "Assigning..." : "Assign Staff"}
              </button>
            </form>
          </section>

          <section className="location-section">
            <div className="section-heading">
              <div>
                <h2>Staff Assignments</h2>
                <p>Manage staff access to inventory locations.</p>
              </div>
            </div>

            {assignments.length === 0 ? (
              <div className="location-empty">
                No staff assignments found.
              </div>
            ) : (
              <div className="location-table-wrapper">
                <table className="location-table">
                  <thead>
                    <tr>
                      <th>Staff Member</th>
                      <th>Location</th>
                      <th>Assigned By</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {assignments.map((assignment) => (
                      <tr key={`${assignment.userId}-${assignment.locationId}`}>
                        <td>
                          <strong>{assignment.user?.name || "Unknown"}</strong>
                          <small>{assignment.user?.email || ""}</small>
                          <small>User ID: {assignment.userId}</small>
                        </td>
                        <td>
                          {assignment.location?.name || "Unknown"}
                          <small>
                            {assignment.location?.code || ""}
                          </small>
                        </td>
                        <td>
                          {assignment.assignedBy?.name || "Unknown"}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="remove-assignment-button"
                            onClick={() =>
                              handleRemoveAssignment(
                                assignment.userId,
                                assignment.locationId
                              )
                            }
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default Locations;
