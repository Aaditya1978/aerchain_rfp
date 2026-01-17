const express = require("express");
const router = express.Router();
const pool = require("../db");
const { v4: uuidv4 } = require("uuid");
const { generateStructuredRfp, compareAndScoreProposals } = require("../utils/llm");
const { sendRfpToVendors, checkAndProcessIncomingEmails } = require("../utils/email");

/**
 * POST /api/rfp
 * Create RFP from natural language input
 */
router.post("/", async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ error: "Text is required" });
    }

    // Generate structured RFP from natural language
    const structuredRfp = await generateStructuredRfp(text);

    // Extract title from text
    const title = text.split("\n")[0].substring(0, 100);

    const id = uuidv4();

    // Store in database
    await pool.query(
      `INSERT INTO rfps (id, raw_input, structured_data, title, status) 
       VALUES ($1, $2, $3, $4, $5)`,
      [id, text, JSON.stringify(structuredRfp), title, "draft"]
    );

    res.json({
      id,
      title,
      structuredRfp,
      status: "draft"
    });
  } catch (error) {
    console.error("Error creating RFP:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/rfp
 * List all RFPs
 */
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, title, structured_data, status, created_at FROM rfps ORDER BY created_at DESC"
    );

    const rfps = result.rows.map(row => ({
      id: row.id,
      title: row.title,
      structuredData: row.structured_data,
      status: row.status,
      createdAt: row.created_at
    }));

    res.json(rfps);
  } catch (error) {
    console.error("Error fetching RFPs:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/rfp/:id
 * Get single RFP with details
 */
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "SELECT * FROM rfps WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "RFP not found" });
    }

    const rfp = result.rows[0];
    res.json({
      id: rfp.id,
      title: rfp.title,
      rawInput: rfp.raw_input,
      structuredData: rfp.structured_data,
      status: rfp.status,
      createdAt: rfp.created_at,
      updatedAt: rfp.updated_at
    });
  } catch (error) {
    console.error("Error fetching RFP:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/rfp/:id/send
 * Send RFP to selected vendors
 */
router.post("/:id/send", async (req, res) => {
  try {
    const { id } = req.params;
    const { vendorIds } = req.body;

    if (!vendorIds || !Array.isArray(vendorIds) || vendorIds.length === 0) {
      return res.status(400).json({ error: "vendorIds array is required" });
    }

    // Get RFP
    const rfpResult = await pool.query("SELECT * FROM rfps WHERE id = $1", [id]);
    if (rfpResult.rows.length === 0) {
      return res.status(404).json({ error: "RFP not found" });
    }
    const rfp = rfpResult.rows[0];

    // Get vendors
    const vendorResult = await pool.query(
      "SELECT * FROM vendors WHERE id = ANY($1::uuid[])",
      [vendorIds]
    );

    if (vendorResult.rows.length === 0) {
      return res.status(404).json({ error: "Vendors not found" });
    }

    // Send emails
    const sendResults = await sendRfpToVendors(rfp, vendorResult.rows);

    // Record RFP-Vendor associations
    for (const vendor of vendorResult.rows) {
      await pool.query(
        `INSERT INTO rfp_vendors (id, rfp_id, vendor_id, status) 
         VALUES ($1, $2, $3, $4)`,
        [uuidv4(), id, vendor.id, "sent"]
      );
    }

    // Update RFP status
    await pool.query(
      "UPDATE rfps SET status = $1 WHERE id = $2",
      ["sent", id]
    );

    res.json({
      success: true,
      message: "RFP sent to vendors",
      results: sendResults
    });
  } catch (error) {
    console.error("Error sending RFP:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/rfp/:id/proposals
 * Get all proposals for an RFP
 */
router.get("/:id/proposals", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT p.id, p.vendor_id, v.name as vendor_name, v.email as vendor_email, 
              p.parsed_data, p.score, p.received_at, p.created_at
       FROM proposals p
       JOIN vendors v ON p.vendor_id = v.id
       WHERE p.rfp_id = $1
       ORDER BY p.received_at DESC`,
      [id]
    );

    const proposals = result.rows.map(row => ({
      id: row.id,
      vendorId: row.vendor_id,
      vendorName: row.vendor_name,
      vendorEmail: row.vendor_email,
      parsedData: row.parsed_data,
      score: row.score,
      receivedAt: row.received_at,
      createdAt: row.created_at
    }));

    res.json(proposals);
  } catch (error) {
    console.error("Error fetching proposals:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/rfp/:id/compare
 * Compare and score proposals for an RFP
 */
router.get("/:id/compare", async (req, res) => {
  try {
    const { id } = req.params;

    // Get RFP
    const rfpResult = await pool.query("SELECT structured_data, comparison_cache, comparison_cache_updated_at FROM rfps WHERE id = $1", [id]);
    if (rfpResult.rows.length === 0) {
      return res.status(404).json({ error: "RFP not found" });
    }
    const rfpStructure = rfpResult.rows[0].structured_data;
    const cachedComparison = rfpResult.rows[0].comparison_cache;
    const cacheUpdatedAt = rfpResult.rows[0].comparison_cache_updated_at;

    // Get proposals and their last update time
    const proposalResult = await pool.query(
      `SELECT p.id, p.vendor_id, v.name as vendor_name, p.parsed_data, MAX(p.created_at) as latest_proposal_time
       FROM proposals p
       JOIN vendors v ON p.vendor_id = v.id
       WHERE p.rfp_id = $1
       GROUP BY p.id, p.vendor_id, v.name, p.parsed_data
       ORDER BY p.created_at DESC`,
      [id]
    );

    if (proposalResult.rows.length === 0) {
      return res.json({
        proposals: [],
        comparison: null,
        recommendation: null,
        message: "No proposals received yet"
      });
    }

    const proposals = proposalResult.rows.map(row => ({
      id: row.id,
      vendorId: row.vendor_id,
      vendorName: row.vendor_name,
      parsedData: row.parsed_data
    }));

    // Check if we need to recompute comparison
    // Recompute if cache is empty or if there are new proposals since last cache update
    const latestProposalTime = new Date(Math.max(...proposalResult.rows.map(r => new Date(r.latest_proposal_time))));
    const needsRecompute = !cachedComparison || !cacheUpdatedAt || new Date(cacheUpdatedAt) < latestProposalTime;

    let comparison;
    
    if (needsRecompute) {
      console.log("🔄 Recomputing proposal comparison (new proposals detected)...");
      // Use AI to compare and score
      comparison = await compareAndScoreProposals(rfpStructure, proposals);

      // Cache the comparison result in the database
      await pool.query(
        "UPDATE rfps SET comparison_cache = $1, comparison_cache_updated_at = NOW() WHERE id = $2",
        [JSON.stringify(comparison), id]
      );

      // Update proposal scores in database
      if (comparison.proposalScores) {
        for (const score of comparison.proposalScores) {
          if (score.vendorIndex !== undefined && proposals[score.vendorIndex]) {
            await pool.query(
              "UPDATE proposals SET score = $1 WHERE id = $2",
              [score.overallScore, proposals[score.vendorIndex].id]
            );
          }
        }
      }
    } else {
    //   console.log("✅ Using cached comparison (no new proposals)");
      // cachedComparison from PostgreSQL JSONB is already an object, not a string
      comparison = typeof cachedComparison === 'string' ? JSON.parse(cachedComparison) : cachedComparison;
    }

    res.json({
      proposals,
      comparison: comparison.proposalScores || [],
      recommendation: comparison.finalRecommendation || null,
      cached: !needsRecompute
    });
  } catch (error) {
    console.error("Error comparing proposals:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/rfp/check-emails
 * Check for incoming vendor responses (manual trigger)
 */
router.post("/check-emails", async (req, res) => {
  try {
    const results = await checkAndProcessIncomingEmails();
    res.json({
      success: true,
      processed: results.length,
      emails: results
    });
  } catch (error) {
    console.error("Error checking emails:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


router.get("/", async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM rfps ORDER BY created_at DESC"
  );
  res.json(result.rows);
});


router.post("/:id/send", async (req, res) => {
  const { id } = req.params;
  const { vendorIds } = req.body;

  const rfpResult = await pool.query(
    "SELECT * FROM rfps WHERE id = $1",
    [id]
  );

  const vendorsResult = await pool.query(
    "SELECT * FROM vendors WHERE id = ANY($1)",
    [vendorIds]
  );

  const rfp = rfpResult.rows[0];

  for (const vendor of vendorsResult.rows) {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: vendor.email,
      subject: `RFP Request – ${rfp.id}`,
      text: `
Hello ${vendor.name},

Please find the RFP details below:

${JSON.stringify(rfp.structured_data, null, 2)}

Regards,
Procurement Team
`
    });
  }

  res.json({ message: "RFP sent to vendors successfully" });
});


const Imap = require("imap-simple");

router.post("/receive", async (req, res) => {
  const config = {
    imap: {
      user: process.env.EMAIL_USER,
      password: process.env.EMAIL_PASS,
      host: "imap.gmail.com",
      port: 993,
      tls: true,
      authTimeout: 3000
    }
  };

  const connection = await Imap.connect(config);
  await connection.openBox("INBOX");

  const searchCriteria = ["UNSEEN"];
  const fetchOptions = { bodies: ["HEADER.FIELDS (SUBJECT)", "TEXT"], markSeen: true };

  const messages = await connection.search(searchCriteria, fetchOptions);

  for (const message of messages) {
    const subjectPart = message.parts.find(p => p.which.includes("SUBJECT"));
    const bodyPart = message.parts.find(p => p.which === "TEXT");

    const emailBody = bodyPart.body;

    // Subject format: "RFP Request – <rfpId>"
    const subject = subjectPart.body.subject[0];
    const rfpId = subject.split("–")[1]?.trim();

    const prompt = `
Extract proposal details from this vendor email and return JSON with:
- totalPrice
- deliveryDays
- paymentTerms
- warranty

Email:
${emailBody}

Return ONLY valid JSON.
`;

    const completion = await groq.chat.completions.create({
      model: "llama3-70b-8192",
      messages: [{ role: "user", content: prompt }]
    });

    const parsedProposal = JSON.parse(
      completion.choices[0].message.content
    );

    await pool.query(
  "INSERT INTO proposals (id, rfp_id, parsed_response, raw_email) VALUES ($1, $2, $3, $4)",
  [uuidv4(), rfpId, parsedProposal, emailBody]
);
  }

  res.json({ message: "Vendor emails processed successfully" });
});


router.get("/:id/compare", async (req, res) => {
  const { id } = req.params;

  const proposalsResult = await pool.query(
    "SELECT * FROM proposals WHERE rfp_id = $1",
    [id]
  );

  res.json(proposalsResult.rows);
});

router.get("/:id/recommendation", async (req, res) => {
  const { id } = req.params;

  const proposalsResult = await pool.query(
    "SELECT parsed_response FROM proposals WHERE rfp_id = $1",
    [id]
  );

  const proposals = proposalsResult.rows.map(p => p.parsed_response);

  const prompt = `
You are a procurement assistant.

Given the following vendor proposals, recommend the best vendor.
Consider price, delivery time, warranty, and payment terms.
Explain clearly WHY.

Proposals:
${JSON.stringify(proposals, null, 2)}
`;

  const completion = await groq.chat.completions.create({
    model: "llama3-70b-8192",
    messages: [{ role: "user", content: prompt }]
  });

  res.json({
    recommendation: completion.choices[0].message.content
  });
});

module.exports = router;