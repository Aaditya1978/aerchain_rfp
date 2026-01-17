const transporter = require("../email");
const imapSimple = require("imap-simple");
const { simpleParser } = require("mailparser");
const pool = require("../db");
const { v4: uuidv4 } = require("uuid");
const { parseVendorResponse } = require("./llm");

/**
 * Send RFP via email to vendors
 * @param {object} rfp - RFP object with structured data
 * @param {array} vendors - Array of vendor objects
 * @returns {Promise}
 */
async function sendRfpToVendors(rfp, vendors) {
  const rfpJson = JSON.stringify(rfp.structured_data, null, 2);
  const rfpContent = formatRfpForEmail(rfp);

  const results = [];

  for (const vendor of vendors) {
    try {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: vendor.email,
        subject: `RFP Request: ${rfp.title || rfp.id}`,
        html: `
          <h2>Request for Proposal (RFP)</h2>
          <p>Dear ${vendor.name},</p>
          <p>We are reaching out with a request for proposal. Please review the requirements below and submit your quote.</p>
          
          <h3>RFP Details:</h3>
          ${rfpContent}
          
          <h3>Structured RFP (JSON):</h3>
          <pre>${rfpJson}</pre>
          
          <p>Please reply to this email with your proposal including pricing, delivery timeline, payment terms, and any other relevant information.</p>
          <p>We look forward to hearing from you.</p>
          <p>Best regards</p>
        `
      };

      await transporter.sendMail(mailOptions);

      // Log the email
      await pool.query(
        "INSERT INTO email_log (id, rfp_id, vendor_id, email_type, subject, sender, recipient) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [
          uuidv4(),
          rfp.id,
          vendor.id,
          "rfp_sent",
          mailOptions.subject,
          process.env.EMAIL_USER,
          vendor.email
        ]
      );

      results.push({ vendor: vendor.name, status: "sent" });
    } catch (error) {
      console.error(`Error sending to ${vendor.email}:`, error.message);
      
      // Provide helpful error messages
      let errorMessage = error.message;
      if (error.code === 'EAUTH' || error.response?.includes('BadCredentials')) {
        errorMessage = `Authentication failed for ${vendor.email}. ⚠️ For Gmail: Use App Password (not account password). Generate at https://myaccount.google.com/apppasswords`;
      } else if (error.code === 'ENOTFOUND') {
        errorMessage = `Email server not found. Check SMTP configuration (host: ${process.env.SMTP_HOST || 'smtp.gmail.com'})`;
      } else if (error.code === 'ECONNREFUSED') {
        errorMessage = `Could not connect to email server. Ensure SMTP server is running on port ${process.env.SMTP_PORT || 587}`;
      }
      
      results.push({ 
        vendor: vendor.name, 
        status: "failed", 
        error: errorMessage 
      });
    }
  }

  return results;
}

/**
 * Format RFP data for email display
 * @param {object} rfp - RFP object
 * @returns {string} HTML formatted RFP
 */
function formatRfpForEmail(rfp) {
  const data = rfp.structured_data;
  let html = "<dl>";

  if (data.items) {
    html += "<dt><strong>Items Required:</strong></dt><dd>";
    html += "<ul>";
    data.items.forEach(item => {
      html += `<li>${item.quantity}x ${item.name}${item.specs ? ` (${item.specs})` : ""}</li>`;
    });
    html += "</ul></dd>";
  }

  if (data.budget) {
    html += `<dt><strong>Budget:</strong></dt><dd>${data.budget}</dd>`;
  }

  if (data.deliveryDays) {
    html += `<dt><strong>Delivery Required:</strong></dt><dd>Within ${data.deliveryDays} days</dd>`;
  }

  if (data.paymentTerms) {
    html += `<dt><strong>Payment Terms:</strong></dt><dd>${data.paymentTerms}</dd>`;
  }

  if (data.warranty) {
    html += `<dt><strong>Warranty:</strong></dt><dd>${data.warranty}</dd>`;
  }

  if (data.additionalRequirements && data.additionalRequirements.length > 0) {
    html += "<dt><strong>Additional Requirements:</strong></dt><dd>";
    html += "<ul>";
    data.additionalRequirements.forEach(req => {
      html += `<li>${req}</li>`;
    });
    html += "</ul></dd>";
  }

  html += "</dl>";
  return html;
}

/**
 * Check for incoming vendor responses
 * @returns {Promise}
 */
async function checkAndProcessIncomingEmails() {
  if (!process.env.IMAP_HOST || !process.env.IMAP_USER || !process.env.IMAP_PASS) {
    console.log("IMAP not configured, skipping email polling");
    return [];
  }

  try {
    console.log("Connecting to IMAP server...");

    // Get vendors we sent RFPs to
    const vendorResult = await pool.query(`
      SELECT DISTINCT v.email, v.name, v.id
      FROM vendors v
      INNER JOIN rfp_vendors rv ON v.id = rv.vendor_id
      ORDER BY v.email
    `);

    const vendorEmails = vendorResult.rows;
    console.log(`Found ${vendorEmails.length} vendors to check`);

    if (vendorEmails.length === 0) {
      console.log("No vendors found, skipping email check");
      return [];
    }

    const connection = await imapSimple.connect({
      imap: {
        user: process.env.IMAP_USER,
        password: process.env.IMAP_PASS,
        host: process.env.IMAP_HOST,
        port: process.env.IMAP_PORT || 993,
        tls: true,
        tlsOptions: { rejectUnauthorized: false }
      }
    });

    console.log("IMAP connected");
    await connection.openBox("INBOX");
    console.log("INBOX opened");

    const processedEmails = [];

    for (const vendor of vendorEmails) {
      console.log(`\n Checking emails from ${vendor.name} (${vendor.email})`);

      const searchCriteria = ["UNSEEN", ["FROM", vendor.email]];
      const fetchOptions = {
        bodies: ["TEXT", "HEADER.FIELDS (SUBJECT FROM)"],
        markSeen: true
      };

      const messages = await connection.search(searchCriteria, fetchOptions);
      console.log(`   Found ${messages.length} unseen emails`);

      for (const message of messages) {
        try {
          let subjectText = "(no subject)";
          let bodyText = "";

          // ----- Extract SUBJECT -----
          const subjectPart = message.parts.find(
            p => p.which && p.which.includes("SUBJECT")
          );

          if (subjectPart?.body?.subject?.[0]) {
            subjectText = subjectPart.body.subject[0];
          }

          // ----- Extract BODY -----
          const bodyPart = message.parts.find(
            p => p.which === "TEXT"
          );

          if (bodyPart && bodyPart.body) {
            bodyText =
              typeof bodyPart.body === "string"
                ? bodyPart.body
                : bodyPart.body.toString("utf8");
          }

          console.log(`Subject: ${subjectText}`);
          console.log(`Body length: ${bodyText.length} chars`);

          if (!bodyText.trim()) {
            console.warn("Empty email body, skipping");
            continue;
          }


          const email = {
            from: vendor.email,
            subject: subjectText,
            text: bodyText,
            vendorId: vendor.id,
            vendorEmail: vendor.email,
            vendorName: vendor.name,
            rfpId : null
          };

          console.log("processing vendor response...");

          await processVendorResponse(email);
          processedEmails.push(email);

          console.log(`Processed proposal for RFP ${rfpId}`);
        } catch (err) {
          console.error("Error processing email:", err.message);
        }
      }
    }

    await connection.end();
    console.log("\nIMAP connection closed");
    console.log(`Processed ${processedEmails.length} emails`);

    return processedEmails;
  } catch (error) {
    console.error("Error checking emails:", error.message);

    if (
      error.message.includes("Invalid credentials") ||
      error.message.includes("Authentication failed")
    ) {
      console.error("Check IMAP_USER / IMAP_PASS");
      console.error("Gmail users: use App Password");
    }

    throw error;
  }
}

/**
 * Process a vendor response email
 * @param {object} email - Email object
 * @returns {Promise}
 */
async function processVendorResponse(email) {
  try {
    /* ------------------ Extract vendor email safely ------------------ */
    const vendorEmailMatch = email.from.match(
      /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
    );

    const vendorEmail = vendorEmailMatch?.[1]?.toLowerCase();

    if (!vendorEmail) {
      console.log("Could not extract vendor email from:", email.from);
      return;
    }

    /* ------------------ Find vendor ------------------ */
    const vendorResult = await pool.query(
      "SELECT id FROM vendors WHERE LOWER(email) = $1",
      [vendorEmail]
    );

    if (vendorResult.rows.length === 0) {
      console.log(`Vendor not found for email: ${vendorEmail}`);
      return;
    }

    const vendorId = vendorResult.rows[0].id;

    /* ------------------ Find RFP ID ------------------ */
    let rfpId = null;

    const rfpMatch =
      email.subject?.match(/RFP Request\s*–\s*([a-f0-9-]{36})/i) ||
      email.subject?.match(/RFP\s*[:\-]\s*([a-f0-9-]{36})/i) ||
      email.text?.match(/([a-f0-9-]{36})/);

    if (rfpMatch) {
      rfpId = rfpMatch[1];
    }

    /* ---- Fallback: most recent RFP sent to this vendor ---- */
    if (!rfpId) {
      try {
        const recentRfpResult = await pool.query(
          `SELECT rfp_id
           FROM rfp_vendors
           WHERE vendor_id = $1
           ORDER BY created_at DESC
           LIMIT 1`,
          [vendorId]
        );

        if (recentRfpResult.rows.length > 0) {
          rfpId = recentRfpResult.rows[0].rfp_id;
        }
      } catch {
        console.warn("rfp_vendors lookup failed, skipping fallback");
      }
    }

    if (!rfpId) {
      console.log("Could not determine RFP for vendor response");
      return;
    }

    /* ------------------ Fetch RFP structure ------------------ */
    const rfpResult = await pool.query(
      "SELECT structured_data FROM rfps WHERE id = $1",
      [rfpId]
    );

    if (rfpResult.rows.length === 0) {
      console.log(`RFP not found: ${rfpId}`);
      return;
    }

    const rfpStructure = rfpResult.rows[0].structured_data;

    /* ------------------ Extract email body safely ------------------ */
    const emailBody =
      (email.html && email.html.trim()) ||
      (email.text && email.text.trim());

    if (!emailBody) {
      console.log("Empty email body, skipping parsing");
      return;
    }

    /* ------------------ Deduplication check ------------------ */
    const exists = await pool.query(
      `SELECT 1
       FROM proposals
       WHERE rfp_id = $1 AND vendor_id = $2`,
      [rfpId, vendorId]
    );

    if (exists.rows.length > 0) {
      console.log("Proposal already exists, skipping duplicate");
      return;
    }

    /* ------------------ AI parsing ------------------ */
    const parsedProposal = await parseVendorResponse(
      emailBody,
      rfpStructure
    );

    /* ------------------ Store proposal ------------------ */
    const proposalId = uuidv4();

    await pool.query(
      `INSERT INTO proposals
       (id, rfp_id, vendor_id, raw_email_body, parsed_data, received_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        proposalId,
        rfpId,
        vendorId,
        emailBody,
        JSON.stringify(parsedProposal)
      ]
    );

    /* ------------------ Log email ------------------ */
    await pool.query(
      `INSERT INTO email_log
       (id, rfp_id, vendor_id, email_type, subject, sender, recipient)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        uuidv4(),
        rfpId,
        vendorId,
        "proposal_received",
        email.subject || "(no subject)",
        vendorEmail,
        process.env.EMAIL_USER
      ]
    );

    console.log(`Processed proposal from ${vendorEmail} for RFP ${rfpId}`);
  } catch (error) {
    console.error("Error in processVendorResponse:", error);
    throw error;
  }
}

module.exports = {
  sendRfpToVendors,
  checkAndProcessIncomingEmails,
  processVendorResponse
};
