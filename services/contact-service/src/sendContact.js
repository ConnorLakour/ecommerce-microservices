const { SESClient, SendEmailCommand } = require("@aws-sdk/client-ses");

const ses = new SESClient({ region: process.env.AWS_REGION || "us-east-1" });

const TO_EMAIL   = process.env.TO_EMAIL;   // lakour6@gmail.com
const FROM_EMAIL = process.env.FROM_EMAIL; // must be SES verified

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};

/**
 * POST /contact
 *
 * Body: { name, email, message }
 *
 * Validates input and sends an email to Connor via SES.
 */
exports.handler = async (event) => {
  // Handle CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers: CORS, body: "" };
  }

  try {
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: "Invalid JSON" }) };
    }

    const { name, email, message } = body;

    // Validate
    if (!name?.trim())    return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: "Name is required" }) };
    if (!email?.trim() || !/\S+@\S+\.\S+/.test(email)) {
      return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: "Valid email is required" }) };
    }
    if (!message?.trim() || message.length < 10) {
      return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: "Message is too short" }) };
    }

    // Send email via SES
    await ses.send(new SendEmailCommand({
      Source: FROM_EMAIL,
      Destination: { ToAddresses: [TO_EMAIL] },
      Message: {
        Subject: {
          Data: `Portfolio contact from ${name}`,
          Charset: "UTF-8",
        },
        Body: {
          Text: {
            Data: [
              `Name:    ${name}`,
              `Email:   ${email}`,
              ``,
              `Message:`,
              message,
            ].join("\n"),
            Charset: "UTF-8",
          },
          Html: {
            Data: `
              <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #e8c547; border-bottom: 1px solid #eee; padding-bottom: 12px;">
                  New message from your portfolio
                </h2>
                <table style="width:100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; width: 80px;">Name</td>
                    <td style="padding: 8px 0;">${escapeHtml(name)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold;">Email</td>
                    <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td>
                  </tr>
                </table>
                <div style="margin-top: 20px;">
                  <p style="font-weight: bold; margin-bottom: 8px;">Message</p>
                  <p style="background: #f5f5f5; padding: 16px; border-radius: 6px; white-space: pre-wrap;">${escapeHtml(message)}</p>
                </div>
              </div>
            `,
            Charset: "UTF-8",
          },
        },
      },
      ReplyToAddresses: [email], // reply goes directly to the sender
    }));

    console.log(`Contact email sent from ${email}`);
    return {
      statusCode: 200,
      headers: CORS,
      body: JSON.stringify({ message: "Message sent successfully" }),
    };
  } catch (err) {
    console.error("sendContact error:", err);
    return {
      statusCode: 500,
      headers: CORS,
      body: JSON.stringify({ error: "Failed to send message" }),
    };
  }
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}