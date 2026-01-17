import { useEffect, useState } from "react";
import api from "./api";

export default function VendorManagement({ onVendorAdded, refreshKey }) {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    contactPerson: "",
    phone: "",
    companyDetails: ""
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchVendors();
  }, [refreshKey]);

  const fetchVendors = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/vendors");
      setVendors(res.data || []);
    } catch (err) {
      setError("Failed to load vendors");
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.email) {
      setError("Name and email are required");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/vendors", formData);
      setFormData({
        name: "",
        email: "",
        contactPerson: "",
        phone: "",
        companyDetails: ""
      });
      setShowForm(false);
      setError("");
      fetchVendors();
      onVendorAdded();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add vendor");
      console.error("Error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Are you sure you want to delete this vendor?")) {
      try {
        await api.delete(`/vendors/${id}`);
        fetchVendors();
      } catch (err) {
        setError("Failed to delete vendor");
        console.error("Error:", err);
      }
    }
  };

  if (loading && !vendors.length) {
    return (
      <div className="card">
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading vendors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">🏢 Vendor Management</h2>
        <button 
          className="btn btn-primary" 
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? "Cancel" : "Add Vendor"}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {showForm && (
        <form onSubmit={handleSubmit} style={{ marginBottom: "2rem" }}>
          <div className="form-group">
            <label htmlFor="name">Vendor Name *</label>
            <input
              id="name"
              type="text"
              value={formData.name}
              onChange={e => setFormData({...formData, name: e.target.value})}
              placeholder="e.g., TechCorp Inc."
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email *</label>
            <input
              id="email"
              type="email"
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
              placeholder="e.g., contact@techcorp.com"
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="contactPerson">Contact Person</label>
            <input
              id="contactPerson"
              type="text"
              value={formData.contactPerson}
              onChange={e => setFormData({...formData, contactPerson: e.target.value})}
              placeholder="e.g., John Smith"
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="phone">Phone</label>
            <input
              id="phone"
              type="tel"
              value={formData.phone}
              onChange={e => setFormData({...formData, phone: e.target.value})}
              placeholder="e.g., +1-555-123-4567"
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="companyDetails">Company Details</label>
            <textarea
              id="companyDetails"
              value={formData.companyDetails}
              onChange={e => setFormData({...formData, companyDetails: e.target.value})}
              placeholder="Any additional information about the vendor..."
              disabled={submitting}
            />
          </div>

          <button type="submit" className="btn btn-success" disabled={submitting}>
            {submitting ? "Adding..." : "Add Vendor"}
          </button>
        </form>
      )}

      {vendors.length === 0 ? (
        <p className="info-message">No vendors added yet. Add your first vendor to get started!</p>
      ) : (
        <div className="list">
          {vendors.map(vendor => (
            <div key={vendor.id} className="list-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div style={{ flex: 1 }}>
                  <h3>{vendor.name}</h3>
                  <p>📧 {vendor.email}</p>
                  {vendor.contactPerson && <p>👤 {vendor.contactPerson}</p>}
                  {vendor.phone && <p>📞 {vendor.phone}</p>}
                  {vendor.companyDetails && <p>ℹ️ {vendor.companyDetails}</p>}
                </div>
                <button 
                  className="btn btn-danger"
                  onClick={() => handleDelete(vendor.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p style={{ marginTop: "1rem", color: "#666", fontSize: "0.9rem" }}>
        Total vendors: {vendors.length}
      </p>
    </div>
  );
}
