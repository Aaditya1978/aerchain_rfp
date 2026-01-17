const nodemailer = require("nodemailer");

// Validate email configuration
if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
  console.warn("⚠️  WARNING: Email credentials not configured!");
  console.warn("   Set EMAIL_USER and EMAIL_PASS in .env file");
  console.warn("   For Gmail: Use App Password from https://myaccount.google.com/apppasswords");
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: process.env.SMTP_PORT || 587,
  secure: process.env.SMTP_SECURE === "true" ? true : false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Test connection on startup
transporter.verify((error, success) => {
  if (error) {
    console.error("Email configuration error:", error.message);
    console.error("   • Check EMAIL_USER and EMAIL_PASS in .env");
    console.error("   • For Gmail: Use an App Password (not account password)");
    console.error("   • Enable 2FA: https://myaccount.google.com/security");
  } else {
    console.log("Email service connected successfully");
  }
});

module.exports = transporter;
