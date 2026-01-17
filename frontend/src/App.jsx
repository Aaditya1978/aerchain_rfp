import { useState } from "react";
import CreateRfp from "./CreateRfp";
import RfpList from "./RfpList";
import VendorManagement from "./VendorManagement";
import SendRfp from "./SendRfp";
import Compare from "./Compare";
import "./App.css";

export default function App() {
  const [selectedRfp, setSelectedRfp] = useState(null);
  const [activeTab, setActiveTab] = useState("rfps");
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRfpCreated = () => {
    setRefreshKey(prev => prev + 1);
    setActiveTab("rfps");
  };

  const handleVendorAdded = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>🤖 AI RFP Management System</h1>
        <p>Intelligent Request for Proposal Management</p>
      </header>

      <nav className="app-nav">
        <button 
          className={activeTab === "rfps" ? "active" : ""} 
          onClick={() => setActiveTab("rfps")}
        >
          RFPs
        </button>
        <button 
          className={activeTab === "vendors" ? "active" : ""} 
          onClick={() => setActiveTab("vendors")}
        >
          Vendors
        </button>
        <button 
          className={activeTab === "create" ? "active" : ""} 
          onClick={() => setActiveTab("create")}
        >
          Create RFP
        </button>
      </nav>

      <main className="app-main">
        {activeTab === "create" && (
          <section className="section">
            <CreateRfp onCreated={handleRfpCreated} />
          </section>
        )}

        {activeTab === "rfps" && (
          <section className="section">
            <RfpList 
              onSelect={setSelectedRfp} 
              refreshKey={refreshKey}
            />
          </section>
        )}

        {activeTab === "vendors" && (
          <section className="section">
            <VendorManagement 
              onVendorAdded={handleVendorAdded}
              refreshKey={refreshKey}
            />
          </section>
        )}

        {selectedRfp && activeTab === "rfps" && (
          <section className="section selected-rfp">
            <div className="rfp-details">
              <h2>Selected RFP: {selectedRfp.title}</h2>
              <pre className="json-display">
                {JSON.stringify(selectedRfp.structuredData, null, 2)}
              </pre>
              
              <SendRfp 
                rfpId={selectedRfp.id} 
                rfpTitle={selectedRfp.title}
              />
              
              <Compare rfpId={selectedRfp.id} />
              
              <button 
                className="btn-secondary"
                onClick={() => setSelectedRfp(null)}
              >
                Close
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}