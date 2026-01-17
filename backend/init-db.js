const pool = require("./db");

async function initializeDatabase() {
  try {
    // Create vendors table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS vendors (
        id UUID PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        contact_person VARCHAR(255),
        phone VARCHAR(20),
        company_details TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Create RFPs table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rfps (
        id UUID PRIMARY KEY,
        raw_input TEXT NOT NULL,
        structured_data JSONB NOT NULL,
        title VARCHAR(255),
        description TEXT,
        status VARCHAR(50) DEFAULT 'draft',
        comparison_cache JSONB,
        comparison_cache_updated_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Create RFP-Vendor mapping table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rfp_vendors (
        id UUID PRIMARY KEY,
        rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
        vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
        sent_at TIMESTAMP,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Create proposals table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS proposals (
        id UUID PRIMARY KEY,
        rfp_id UUID NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
        vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
        raw_email_body TEXT,
        parsed_data JSONB,
        score FLOAT,
        recommendation TEXT,
        received_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Create email log table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_log (
        id UUID PRIMARY KEY,
        rfp_id UUID REFERENCES rfps(id) ON DELETE CASCADE,
        vendor_id UUID REFERENCES vendors(id) ON DELETE CASCADE,
        email_type VARCHAR(50),
        subject VARCHAR(255),
        body TEXT,
        sender VARCHAR(255),
        recipient VARCHAR(255),
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    console.log("Database initialized successfully!");
    process.exit(0);
  } catch (err) {
    console.error("Error initializing database:", err);
    process.exit(1);
  }
}

initializeDatabase();
