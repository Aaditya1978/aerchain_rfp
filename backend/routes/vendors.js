const express = require("express");
const router = express.Router();
const pool = require("../db");
const { v4: uuidv4 } = require("uuid");

/**
 * POST /api/vendors
 * Add a new vendor
 */
router.post("/", async (req, res) => {
  try {
    const { name, email, contactPerson, phone, companyDetails } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const id = uuidv4();

    await pool.query(
      `INSERT INTO vendors (id, name, email, contact_person, phone, company_details) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, name, email, contactPerson || null, phone || null, companyDetails || null]
    );

    res.json({
      id,
      name,
      email,
      contactPerson: contactPerson || null,
      phone: phone || null,
      companyDetails: companyDetails || null
    });
  } catch (error) {
    console.error("Error adding vendor:", error);
    
    // Check if it's a duplicate email error
    if (error.code === "23505") {
      return res.status(400).json({ error: "Email already exists" });
    }
    
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/vendors
 * List all vendors
 */
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, contact_person, phone, company_details, created_at FROM vendors ORDER BY created_at DESC"
    );

    const vendors = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      contactPerson: row.contact_person,
      phone: row.phone,
      companyDetails: row.company_details,
      createdAt: row.created_at
    }));

    res.json(vendors);
  } catch (error) {
    console.error("Error fetching vendors:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/vendors/:id
 * Get single vendor
 */
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "SELECT * FROM vendors WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Vendor not found" });
    }

    const row = result.rows[0];
    res.json({
      id: row.id,
      name: row.name,
      email: row.email,
      contactPerson: row.contact_person,
      phone: row.phone,
      companyDetails: row.company_details,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error("Error fetching vendor:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/vendors/:id
 * Update vendor
 */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, contactPerson, phone, companyDetails } = req.body;

    const result = await pool.query(
      `UPDATE vendors 
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           contact_person = COALESCE($3, contact_person),
           phone = COALESCE($4, phone),
           company_details = COALESCE($5, company_details),
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [name, email, contactPerson, phone, companyDetails, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Vendor not found" });
    }

    const row = result.rows[0];
    res.json({
      id: row.id,
      name: row.name,
      email: row.email,
      contactPerson: row.contact_person,
      phone: row.phone,
      companyDetails: row.company_details,
      updatedAt: row.updated_at
    });
  } catch (error) {
    console.error("Error updating vendor:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/vendors/:id
 * Delete vendor
 */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM vendors WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Vendor not found" });
    }

    res.json({ success: true, message: "Vendor deleted" });
  } catch (error) {
    console.error("Error deleting vendor:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
