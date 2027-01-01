const { Resend } = require("resend");
const { escapeHtml } = require("./http");

const frontendUrl = () => process.env.FRONTEND_URL || "https://www.sahanvi.com";

// Each paragraph is plain text and is escaped here, so names and addresses
// typed by customers or vendors can never inject markup.
function sendEmail({ to, subject, heading, paragraphs, button }) {
  if (!process.env.RESEND_API_KEY || !to) return Promise.resolve();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#231a24;line-height:1.55;">
      <h2 style="color:#74351f;">${escapeHtml(heading)}</h2>
      ${paragraphs.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
      ${button ? `<p style="margin:24px 0;"><a href="${escapeHtml(button.url)}" style="background:#74351f;color:#fff;padding:12px 28px;border-radius:4px;text-decoration:none;">${escapeHtml(button.label)}</a></p>` : ""}
      <p style="color:#6f6472;font-size:12px;border-top:1px solid #e6dce5;padding-top:16px;">Sahanvi Handloom Sarees</p>
    </div>`;
  return resend.emails
    .send({ from: "Sahanvi Handloom <no-reply@sahanvi.com>", to, subject, html })
    .then((result) => result?.error && console.error("Email rejected:", result.error.message))
    .catch((error) => console.error("Email failed:", error.message));
}

module.exports = { sendEmail, frontendUrl };
