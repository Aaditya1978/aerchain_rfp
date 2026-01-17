# 🤖 AI-Powered RFP Management System

An intelligent web application that streamlines the Request for Proposal (RFP) workflow using AI and automation. This system helps procurement managers create RFPs, manage vendors, send proposals, receive responses, and make data-driven vendor selection decisions.

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
- [Configuration](#configuration)
- [Running Locally](#running-locally)
- [API Documentation](#api-documentation)
- [Design Decisions](#design-decisions)
- [AI Integration](#ai-integration)
- [Email Configuration](#email-configuration)
- [Known Limitations](#known-limitations)
- [Future Enhancements](#future-enhancements)

## ✨ Features

### 1. **Natural Language RFP Creation**
- Convert natural language procurement requests into structured RFPs using AI
- Example: "I need 20 laptops with 16GB RAM, 15 monitors, budget $50k, delivery in 30 days"
- Automatically extracts: items, quantities, specs, budget, timeline, payment terms, warranty

### 2. **Vendor Management**
- Store vendor information (name, email, contact person, phone, company details)
- Easy vendor CRUD operations
- Quick reference for RFP distribution

### 3. **Email-Based RFP Distribution**
- Send RFPs to multiple vendors via email simultaneously
- RFPs include both structured JSON and human-readable format
- Automatic email logging for audit trail

### 4. **Intelligent Proposal Parsing**
- Receive vendor responses via email
- AI automatically extracts structured data from messy email responses
- Parses: pricing, delivery dates, payment terms, warranty, completeness

### 5. **Proposal Comparison & Scoring**
- Side-by-side comparison of all vendor proposals
- AI-powered scoring system (0-100) based on RFP alignment
- Highlights strengths, weaknesses, and risks for each vendor
- AI-generated recommendation with reasoning

### 6. **Real-time Email Polling**
- Automatic background monitoring for incoming vendor responses
- Manual check option for on-demand polling
- Auto-refresh UI every 5 seconds when waiting for responses

## 🏗️ Tech Stack

### Frontend
- **React 19** - UI framework
- **Vite** - Build tool and dev server
- **Axios** - HTTP client
- **CSS3** - Styling with gradients and animations

### Backend
- **Node.js** - Runtime
- **Express.js** - REST API framework
- **PostgreSQL** - Primary database
- **Nodemailer** - Email sending (SMTP)
- **IMAP** - Email receiving

### AI/LLM
- **Groq API** (Primary) - Fast LLM inference with Llama 3
- **OpenAI API** (Fallback) - GPT-3.5 Turbo for structured data generation
- Configurable, uses available provider

### Architecture Highlights
- Microservices-friendly REST API design
- Separation of concerns (routes, utilities, database layer)
- Async/await for all database and API calls
- Comprehensive error handling


## 📋 Prerequisites

- **Node.js**: v18+ (check with `node --version`)
- **PostgreSQL**: v12+ running locally or remotely
- **Email Setup**: Gmail or any SMTP provider with IMAP access
- **API Keys**:
  - Groq API key (free tier: https://console.groq.com) OR
  - OpenAI API key (paid: https://platform.openai.com)

## 🚀 Installation & Setup
    Available in QUICKSTART.md

## 📡 API Documentation

### RFP Endpoints

#### Create RFP from Natural Language
```
POST /api/rfp
Content-Type: application/json

{
  "text": "I need 20 laptops with 16GB RAM and 15 monitors for our office. Budget $50,000, delivery in 30 days, net 30 payment terms, 1 year warranty."
}

Response:
{
  "id": "uuid",
  "title": "I need 20 laptops with 16GB RAM...",
  "structuredRfp": {
    "items": [
      { "name": "laptop", "quantity": 20, "specs": "16GB RAM" },
      { "name": "monitor", "quantity": 15, "specs": "27-inch" }
    ],
    "budget": "50000 USD",
    "deliveryDays": 30,
    "paymentTerms": "net 30",
    "warranty": "1 year"
  },
  "status": "draft"
}
```

#### List All RFPs
```
GET /api/rfp

Response:
[
  {
    "id": "uuid",
    "title": "...",
    "structuredData": {...},
    "status": "draft|sent|received",
    "createdAt": "2026-01-13T10:00:00Z"
  }
]
```

#### Get Single RFP
```
GET /api/rfp/:id

Response: { ...full RFP data }
```

#### Send RFP to Vendors
```
POST /api/rfp/:id/send
Content-Type: application/json

{
  "vendorIds": ["vendor-id-1", "vendor-id-2"]
}

Response:
{
  "success": true,
  "message": "RFP sent to vendors",
  "results": [
    { "vendor": "TechCorp", "status": "sent" },
    { "vendor": "SupplyCo", "status": "sent" }
  ]
}
```

#### Get Proposals for RFP
```
GET /api/rfp/:id/proposals

Response:
[
  {
    "id": "proposal-id",
    "vendorId": "vendor-id",
    "vendorName": "TechCorp",
    "vendorEmail": "contact@techcorp.com",
    "parsedData": {
      "proposedPrice": "48000",
      "currency": "USD",
      "deliveryDate": "2026-02-15",
      "paymentTerms": "net 45",
      "warranty": "2 years",
      "completeness": 95
    },
    "score": null,
    "receivedAt": "2026-01-13T11:30:00Z"
  }
]
```

#### Compare Proposals & Get Recommendation
```
GET /api/rfp/:id/compare

Response:
{
  "proposals": [...],
  "comparison": [
    {
      "vendorIndex": 0,
      "vendorName": "TechCorp",
      "overallScore": 92,
      "strengths": ["Competitive pricing", "Fast delivery"],
      "weaknesses": ["Limited warranty"],
      "recommendation": "yes",
      "riskAssessment": "low"
    }
  ],
  "recommendation": {
    "recommendedVendorIndex": 0,
    "recommendedVendorName": "TechCorp",
    "reasoning": "Best overall value with...",
    "alternativeOptions": ["SupplyCo"],
    "keyConsiderations": [...]
  }
}
```

### Vendor Endpoints

#### Add Vendor
```
POST /api/vendors
{
  "name": "TechCorp Inc.",
  "email": "contact@techcorp.com",
  "contactPerson": "John Smith",
  "phone": "+1-555-123-4567",
  "companyDetails": "Leading supplier of IT equipment"
}
```

#### List Vendors
```
GET /api/vendors
```

#### Get Single Vendor
```
GET /api/vendors/:id
```

#### Update Vendor
```
PUT /api/vendors/:id
{ ...fields to update }
```

#### Delete Vendor
```
DELETE /api/vendors/:id
```

## Design Decisions

### 1. **Database Schema Design**
- **Normalization**: Separate tables for RFPs, Vendors, Proposals, with proper foreign keys
- **JSONB for Unstructured Data**: RFP structured_data and Proposals parsed_data stored as JSONB for flexibility
- **Audit Trail**: email_log table tracks all communications
- **Status Tracking**: rfp_vendors junction table tracks RFP distribution status

### 2. **RFP Structuring Strategy**
- **Flexible Field Set**: items, budget, deliveryDays, paymentTerms, warranty, additionalRequirements
- **AI-Generated Fields**: No manual input required; AI extracts all fields from natural language
- **Reusability**: Structured format enables comparison, scoring, and sending across all workflows

### 3. **AI Integration Approach**
- **LLM for Parsing**: Use AI to turn unstructured email responses into structured JSON
- **Scoring System**: LLM evaluates how well each proposal matches RFP requirements (0-100)
- **Reasoning**: AI provides explanations for recommendations, not just scores
- **Flexible Provider**: System works with Groq (primary) or OpenAI (fallback)

### 4. **Email Workflow**
- **Manual Polling**: Backend checks IMAP every 5 seconds via frontend request
- **Auto-Assignment**: System matches responses to vendors by email address
- **Smart Linking**: Uses email subject/body to find associated RFP
- **One-Way Send**: Outbound via SMTP, inbound via IMAP (no two-way sync required)

### 5. **UI/UX Philosophy**
- **Tab-Based Navigation**: Separate RFP, Vendor, Create views for clarity
- **Real-Time Updates**: Auto-refresh when waiting for proposal responses
- **Progressive Disclosure**: Detailed data in collapsible sections
- **Visual Feedback**: Status badges, score bars, success/error messages
- **Responsive Design**: Works on mobile and desktop

### 6. **Data Flow Architecture**
```
Natural Language
    ↓
  [AI] → Structured RFP
    ↓
Database (PostgreSQL)
    ↓
Send to Vendors via Email
    ↓
Vendors Reply via Email
    ↓
Receive & Parse with AI
    ↓
Store Proposals
    ↓
Compare & Score with AI
    ↓
Display Recommendation
```

## AI Integration

### LLM Endpoints Used

#### 1. RFP Generation (`generateStructuredRfp`)
- **Purpose**: Convert natural language into structured JSON
- **Model**: Groq (llama3-70b) or OpenAI (gpt-3.5-turbo)
- **Temperature**: 0.3 (deterministic)
- **Example Input**: "I need 20 laptops with 16GB RAM..."
- **Example Output**: Structured JSON with items, budget, specs

#### 2. Proposal Parsing (`parseVendorResponse`)
- **Purpose**: Extract key data from vendor email responses
- **Model**: Same as above
- **Temperature**: 0.2 (very deterministic)
- **Extracted Fields**: Price, delivery, terms, warranty, completeness, notes

#### 3. Proposal Comparison (`compareAndScoreProposals`)
- **Purpose**: Score proposals and recommend best vendor
- **Model**: Same as above
- **Temperature**: 0.3
- **Output**: Scores, strengths/weaknesses, final recommendation with reasoning

### Prompt Engineering Decisions

- **Explicit Format**: Prompts specify JSON output format with examples
- **Field Definitions**: Each field has clear definition in prompt
- **Null Handling**: System handles missing data gracefully
- **Context**: Original RFP requirements provided to comparison scorer

### Cost Optimization

- **Groq Preference**: Free API, fast inference (~100ms latency)
- **Limited Scoring**: Only runs when user explicitly compares proposals
- **Batch Processing**: One request per comparison (not per proposal)
- **Caching**: Could be added to avoid re-parsing same email

## Email Configuration

### SMTP (Sending)
- **Provider**: Gmail, Office 365, or any SMTP server
- **Configuration**: `email.js` uses Nodemailer
- **Authentication**: App passwords or OAuth2 (use app passwords for simplicity)
- **HTML Templates**: RFPs formatted with human-readable HTML + JSON

### IMAP (Receiving)
- **Provider**: Gmail, Office 365, or any IMAP server
- **Configuration**: `utils/email.js` handles IMAP connection
- **Polling**: Manual trigger via `/api/rfp/check-emails` endpoint
- **Parser**: mailparser extracts text/HTML from email bodies
- **Error Handling**: Continues if one email fails

### Gmail Specifics
1. Enable Less Secure App Access (or use App Passwords)
2. SMTP: smtp.gmail.com:587
3. IMAP: imap.gmail.com:993
4. Use generated App Password (not account password)

## Known Limitations

### Email Handling
- **No attachment parsing**: PDFs and attachments are ignored (only text/HTML extracted)
- **Manual polling**: Not true real-time (checks every 5 seconds)
- **Single mailbox**: Doesn't support multiple vendor inbox folders
- **No threading**: Each response treated independently, no conversation history

### AI/LLM
- **API rate limits**: Groq has 30 req/min free tier limit
- **Token limits**: Large vendor responses may hit token limits
- **Hallucination**: AI-generated recommendations are hints, not gospel
- **Context loss**: Subsequent proposals don't see earlier vendor responses

### Scalability
- **Single-user only**: No multi-tenant or user authentication
- **No real-time collab**: Single user at a time
- **Sequential processing**: Large batch RFPs could be slow
- **Database size**: JSONB fields grow large with many proposals

### UI/UX
- **Basic auth**: No login system (deploy with API gateway authentication)
- **No file uploads**: Can't manually attach documents to RFPs
- **Mobile**: Responsive but not optimized for small screens
- **Accessibility**: WCAG A compliance not yet tested

## Future Enhancements

### Phase 1: Core Improvements
- [ ] User authentication and multi-user support
- [ ] RFP versioning and edit history
- [ ] Attachment handling (PDF parsing, document extraction)
- [ ] RFP templates for recurring procurements
- [ ] Proposal deadline tracking and reminders

### Phase 2: Advanced Features
- [ ] Real-time email webhooks (instead of polling)
- [ ] Vendor performance scoring over time
- [ ] Budget vs. actual tracking
- [ ] Integration with procurement systems (SAP, Oracle)
- [ ] Document generation (contracts, POs)
- [ ] Audit trail and compliance reports

### Phase 3: AI Enhancements
- [ ] Custom scoring models per organization
- [ ] Vendor risk analysis (financial stability, reputation)
- [ ] Duplicate RFP detection
- [ ] Auto-negotiation suggestions
- [ ] Predictive vendor performance

### Phase 4: Scale & Operations
- [ ] Docker containerization
- [ ] Kubernetes deployment
- [ ] Automated testing (Jest, Cypress)
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] APM and monitoring (DataDog, New Relic)
- [ ] Backup and disaster recovery
