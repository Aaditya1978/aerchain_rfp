# Prerequisites

- Node.js v18 or higher
- npm (comes with Node.js)
- PostgreSQL database
- An email account (Gmail recommended) with App Passwords enabled
- API keys for Groq and OpenAI

# Quick Start Guide

follow the prompts to configure your `.env` file.

## Manual Setup (Step-by-Step)

### Step 1: Configure Backend

```bash

# Copy environment template
cp ../.env.example.backend ../backend/.env
cp ../.env.example.frontend ../frontend/.env.local

# Edit .env file with your credentials
# nano .env  # or use your editor
```

**Required in .env in backend:**
```
DATABASE_URL=postgresql://postgres:12345@localhost:5432/rfp_system
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
IMAP_USER=your_email@gmail.com
IMAP_PASS=your_app_password
GROQ_API_KEY=your_key_here
OPENAI_API_KEY=your_key_here
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
IMAP_HOST=imap.gmail.com
IMAP_PORT=993
PORT=3000
NODE_ENV=development
```

**Required in .env.local in frontend:**
```
VITE_API_URL=http://localhost:3000/api
```


### Step 2: Initialize Database

```bash
# Make sure PostgreSQL is running
# (or start Docker: docker run -d --name postgres-rfp -e POSTGRES_PASSWORD=12345 -p 5432:5432 postgres)

# Create database
createdb rfp_system

# Initialize schema
npm run init-db
```

### Step 3: Start Backend

```bash
npm run dev
# Server will run on http://localhost:3000
```

### Step 4: Start Frontend

In a new terminal:
```bash
cd frontend
npm run dev
# Frontend will run on http://localhost:5173
```

### Step 5: Open in Browser

Navigate to: **http://localhost:5173**

## 📋 Workflow Tutorial

### 1. Create an RFP
- Click "Create RFP" tab
- Describe your procurement needs (use the example provided or write your own)
- Click "Create RFP"
- See the AI-generated structured data

### 2. Add Vendors
- Click "Vendors" tab
- Click "Add Vendor"
- Fill in vendor details (name, email required)
- Click "Add Vendor"
- Repeat for multiple vendors

### 3. Send RFP to Vendors
- Click "RFPs" tab
- Click on an RFP to select it
- In the "Send RFP to Vendors" section, check vendors you want to send to
- Click "Send"
- Check your email to confirm RFP was sent

### 4. Wait for Vendor Responses
- Have vendor reply to the email with their proposal
- The system will auto-check for responses every 5 seconds
- Or click "Check Emails" button manually
- Proposals will appear in the "Proposal Comparison" section

### 5. Review Recommendations
- Once proposals arrive, the system shows:
  - Individual proposal cards with parsed data
  - AI-generated scores for each vendor
  - Final recommendation explaining which vendor to select



##  Troubleshooting

### Backend won't start
```bash
# Check Node version
node --version  # Should be v18+

# Check PostgreSQL connection
psql -U postgres -d rfp_system -c "SELECT 1"

# Check .env exists
ls -la backend/.env
```

### Frontend won't start
```bash
# Clear cache and reinstall
cd frontend
rm -rf node_modules package-lock.json
npm install

# Try again
npm run dev
```

### Database errors
```bash
# Recreate database
dropdb rfp_system
createdb rfp_system
cd backend && npm run init-db
```

### Email not working
```bash
# Check .env credentials
cat backend/.env | grep EMAIL

# For Gmail: generate App Password at https://myaccount.google.com/apppasswords
# Use App Password, NOT your account password
```

### AI not responding
```bash
# Check API keys
cat backend/.env | grep -i api

# Verify Groq API is working:
curl https://api.groq.com/health  # (might return 404, that's ok)

# Or test OpenAI key by checking your account balance
```

## Sample Data for Testing

### Sample RFP Creation Text
```
I need to procure equipment for our new office. We need:
- 25 high-performance laptops with 16GB RAM and 512GB SSD
- 20 4K monitors 27-inch 
- 5 standing desks
- 10 ergonomic chairs

Total budget is $75,000. We need everything delivered within 45 days.
Payment terms: Net 60. Warranty requirement: 2 years on all items.
Please include installation and setup support.
```

### Sample Vendor Response (Email)
```
Hello,

Thank you for the RFP. We're excited to quote on this.

Here's our offer:
- Laptops (25x): $35,000 (includes 16GB RAM, 512GB SSD, 3-year warranty)
- Monitors (20x): $15,000 (27" 4K, 1-year warranty)
- Standing desks (5x): $5,000
- Chairs (10x): $3,500

Total: $58,500

Delivery: 30 days from order
Payment terms: Net 45
Installation support included

Best regards,
TechSupply Inc.
```

