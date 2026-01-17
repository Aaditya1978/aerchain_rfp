const Groq = require("groq-sdk");
const OpenAI = require("openai");

let groq = null;
let openai = null;

// Initialize Groq if API key is provided
if (process.env.GROQ_API_KEY) {
  groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
  });
}

// Initialize OpenAI if API key is provided
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });
}

/**
 * Extract and parse JSON from LLM response, handling markdown formatting
 * @param {string} content - Raw LLM response content
 * @returns {object} Parsed JSON object
 */
function extractJSON(content) {
  try {
    let jsonStr = content;
    
    // Remove markdown code blocks
    jsonStr = jsonStr.replace(/```(?:json)?\n?|\n?```/g, "");
    
    // Remove markdown bold/italic formatting
    jsonStr = jsonStr.replace(/\*\*/g, "").replace(/\*(?!\w)/g, "").replace(/__/g, "").replace(/_(?!\w)/g, "");
    
    // Find the first { and last } to extract the JSON object
    const jsonStart = jsonStr.indexOf("{");
    const jsonEnd = jsonStr.lastIndexOf("}");
    
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error("No JSON object found in response");
    }
    
    jsonStr = jsonStr.substring(jsonStart, jsonEnd + 1).trim();
    
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Failed to extract JSON from:", content.substring(0, 150));
    throw new Error("Failed to parse JSON from LLM response: " + error.message);
  }
}

/**
 * Generate structured RFP from natural language using LLM
 * @param {string} text - Natural language description
 * @returns {object} Structured RFP object
 */
async function generateStructuredRfp(text) {
  const prompt = `
You are an expert procurement specialist. Convert the following natural language procurement request into a structured JSON format.

The user is describing what they need to procure. Extract and structure the following information:
- items: array of items with name, quantity, and specifications
- budget: total budget (with currency)
- deliveryDays: required delivery timeline in days
- paymentTerms: payment terms (e.g., net 30, net 60)
- warranty: warranty requirements
- additionalRequirements: any other requirements mentioned

User Request:
"${text}"

Return ONLY valid JSON (no markdown, no explanations). If a field is not mentioned, use null.
Example format:
{
  "items": [{"name": "laptop", "quantity": 20, "specs": "16GB RAM"}],
  "budget": "50000 USD",
  "deliveryDays": 30,
  "paymentTerms": "net 30",
  "warranty": "1 year",
  "additionalRequirements": []
}`;

  try {
    let response;
    
    if (groq) {
      response = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 2048
      });
    } else if (openai) {
      response = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 2048
      });
    } else {
      throw new Error("No LLM provider configured");
    }

    const content = response.choices[0].message.content;
    // Remove markdown code blocks if present
    return extractJSON(content);
  } catch (error) {
    console.error("Error generating RFP:", error);
    throw error;
  }
}

/**
 * Parse vendor response using LLM
 * @param {string} emailBody - Raw email content from vendor
 * @param {object} rfpStructure - The original RFP structure
 * @returns {object} Parsed proposal data
 */
async function parseVendorResponse(emailBody, rfpStructure) {
  const prompt = `
You are an expert in parsing vendor proposals and procurement responses. 
Analyze the following vendor response to an RFP and extract structured data.

Original RFP Requirements:
${JSON.stringify(rfpStructure, null, 2)}

Vendor Response Email:
"${emailBody}"

Extract the following information from the vendor response:
- proposedPrice: the proposed price for the entire order
- currency: currency type
- itemPrices: array of individual item prices
- deliveryDate: proposed delivery date
- paymentTerms: proposed payment terms
- warranty: warranty offered
- otherTerms: any additional terms or conditions
- completeness: percentage of RFP requirements addressed (0-100)
- notes: any special notes or concerns

Return ONLY valid JSON (no markdown, no explanations). If information is not provided, use null.`;

  try {
    let response;
    
    if (groq) {
      response = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 2048
      });
    } else if (openai) {
      response = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 2048
      });
    } else {
      throw new Error("No LLM provider configured");
    }

    const content = response.choices[0].message.content;
    return extractJSON(content);
  } catch (error) {
    console.error("Error parsing vendor response:", error);
    throw error;
  }
}

/**
 * Score and compare proposals using LLM
 * @param {object} rfpStructure - Original RFP structure
 * @param {array} proposals - Array of parsed proposals
 * @returns {object} Scoring and recommendation
 */
async function compareAndScoreProposals(rfpStructure, proposals) {
  const proposalsSummary = proposals.map((p, idx) => ({
    index: idx,
    vendor: p.vendorName,
    ...p.parsedData
  }));

  const prompt = `
You are an expert procurement evaluator. Compare and score the following vendor proposals against the RFP requirements.

RFP Requirements:
${JSON.stringify(rfpStructure, null, 2)}

Proposals:
${JSON.stringify(proposalsSummary, null, 2)}

For each proposal, provide:
1. Overall score (0-100)
2. Strengths
3. Weaknesses
4. Recommendation (yes/no/maybe)
5. Risk assessment

Then provide a final recommendation on which vendor to select and why.

Return a JSON object with:
{
  "proposalScores": [
    {
      "vendorIndex": 0,
      "vendorName": "vendor name",
      "overallScore": 85,
      "strengths": [],
      "weaknesses": [],
      "recommendation": "yes",
      "riskAssessment": "low"
    }
  ],
  "finalRecommendation": {
    "recommendedVendorIndex": 0,
    "recommendedVendorName": "vendor name",
    "reasoning": "explanation",
    "alternativeOptions": ["vendor2", "vendor3"],
    "keyConsiderations": []
  }
}`;

  try {
    let response;
    
    if (groq) {
      response = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 3000
      });
    } else if (openai) {
      response = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 3000
      });
    } else {
      throw new Error("No LLM provider configured");
    }

    const content = response.choices[0].message.content;
    return extractJSON(content);
  } catch (error) {
    console.error("Error comparing proposals:", error);
    throw error;
  }
}

module.exports = {
  generateStructuredRfp,
  parseVendorResponse,
  compareAndScoreProposals
};
