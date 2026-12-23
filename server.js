
import express from "express";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { WebClient } from "@slack/web-api";
import { google } from "googleapis";

dotenv.config();

const app = express();

app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(
    path.join(process.cwd(), "public", "index.html")
  );
});

const slack = new WebClient(process.env.SLACK_BOT_TOKEN);
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

if (process.env.GOOGLE_REFRESH_TOKEN) {
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN
  });
}

const gmail = google.gmail({
  version: "v1",
  auth: oauth2Client
});

// Step 1: Read Slack conversations
async function readSlackMessages() {
  const response = await slack.conversations.history({
    channel: process.env.SLACK_CHANNEL_ID,
    limit: 100
  });

  return (response.messages || [])
    .reverse()
    .map(message => message.text || "")
    .filter(Boolean)
    .join("\n");
}

// Step 2: Generate email using OpenAI
async function generateEmail(conversations) {
  const response = await openai.responses.create({
    model: "gpt-5.2",
    
instructions: `You are a professional accounting assistant for GATP Team.

Prepare a weekly work update email addressed to Cody.

STYLE:
- Professional, polite and natural.
- Keep the email around 150–250 words, depending on the work discussed.
- Do not make it unnecessarily long or too short.
- Use short paragraphs and bullet points.
- Group related accounting tasks together.
- Include important pending items, payment issues and requests.
- Preserve dates, amounts, customer names and reference numbers.
- Never invent information or repeat tasks.
- Only include information supported by Slack conversations.
- Do not claim attachments exist unless confirmed.

EMAIL FORMAT:

Hi Cody,

Hope you're doing well.

Here's an update on the work we've completed last week:

[Completed work and accounting updates]

[Bank reconciliation, invoices and reports]

[Pending items and access requests]

[Important payment issues, if applicable]

Thanks & Regards,
GATP Team

Return valid JSON with exactly two fields: subject and body.
`,
    input: conversations,
    text: {
      format: {
        type: "json_schema",
        name: "email_draft",
        strict: true,
        schema: {
          type: "object",
          properties: {
            subject: { type: "string" },
            body: { type: "string" }
          },
          required: ["subject", "body"],
          additionalProperties: false
        }
      }
    }
  });

  return JSON.parse(response.output_text);
}

// Step 3: Create Gmail draft (never send)
async function createGmailDraft(email) {
  const message = [
    `To: ${process.env.EMAIL_RECIPIENT}`,
    `Subject: ${email.subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    email.body
  ].join("\r\n");

  const encodedMessage = Buffer
    .from(message)
    .toString("base64url");

  const result = await gmail.users.drafts.create({
    userId: "me",
    requestBody: {
      message: {
        raw: encodedMessage
      }
    }
  });

  return result.data.id;
}

// Main workflow
app.post("/api/generate-draft", async (req, res) => {
  try {
    const conversations = await readSlackMessages();

    if (!conversations) {
      return res.status(400).json({
        error: "No Slack messages found."
      });
    }

    const email = await generateEmail(conversations);
    const draftId = await createGmailDraft(email);

    res.json({
      success: true,
      subject: email.subject,
      body: email.body,
      draftId,
      message: "Gmail draft created successfully."
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: error.message || "Something went wrong."
    });
  }
});

// Google OAuth login
app.get("/api/auth/google", (req, res) => {
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: [
      "https://www.googleapis.com/auth/gmail.compose"
    ],
    prompt: "consent"
  });

  res.redirect(url);
});

// Google OAuth callback
app.get("/api/auth/callback", async (req, res) => {
  try {
    const { tokens } = await oauth2Client.getToken(req.query.code);

    oauth2Client.setCredentials(tokens);

    res.send(`
      <h2>Google connected successfully!</h2>
      <p>Save your refresh token securely in your .env file:</p>
      <pre>${tokens.refresh_token || "No new refresh token returned. Preserve your existing token."}</pre>
    `);
  } catch (error) {
    res.status(500).send("Google authentication failed.");
  }
});

if (process.env.NODE_ENV !== "production") {
  app.listen(process.env.PORT || 3000, () => {
    console.log("Server running at http://localhost:3000");
  });
}

export default app;
