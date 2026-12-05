export const CONTACT_REPLY_MAX_LENGTH = 3000;

export function contactReplySubject(subject: string) {
  return `Re: ${subject}`;
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function escapeHtmlWithBreaks(value: string) {
  return escapeHtml(value).replace(/\r?\n/g, "<br />");
}

export function buildReplyEmail({
  replyMessage,
  originalMessage,
}: {
  replyMessage: string;
  originalMessage: string;
}) {
  const safeReplyMessage = escapeHtmlWithBreaks(replyMessage);
  const safeOriginalMessage = escapeHtmlWithBreaks(originalMessage);

  return `
    <div style="margin:0;padding:0;background:#eef3f8;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
      <div style="max-width:720px;margin:0 auto;padding:34px 16px;">
        <div style="overflow:hidden;border-radius:24px;background:#ffffff;border:1px solid #dbe3ef;box-shadow:0 24px 60px rgba(15,23,42,0.14);">
          <div style="padding:0;background:#07111f;color:#ffffff;">
            <div style="height:6px;background:#12d6c5;"></div>
            <div style="padding:28px 32px;">
              <div style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#67e8f9;font-weight:900;">CineHub</div>
              <h1 style="margin:10px 0 0;font-size:27px;line-height:1.2;font-weight:900;">Thanks for reaching out</h1>
              <p style="margin:12px 0 0;color:#cbd5e1;font-size:14px;line-height:1.7;">Here is a reply from Huynh Chu Minh Khoi about your message.</p>
            </div>
          </div>
          <div style="padding:30px 32px;">
            <div style="padding:22px 24px;border-radius:18px;background:#ffffff;border:1px solid #e2e8f0;color:#0f172a;font-size:16px;line-height:1.75;">${safeReplyMessage}</div>
            <div style="height:1px;background:#e5e7eb;margin:28px 0;"></div>
            <div style="margin-bottom:12px;color:#64748b;font-size:12px;font-weight:900;letter-spacing:0.14em;text-transform:uppercase;">Original message</div>
            <div style="padding:18px 20px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;border-left:5px solid #94a3b8;color:#334155;font-size:14px;line-height:1.7;">${safeOriginalMessage}</div>
          </div>
          <div style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e5e7eb;color:#64748b;font-size:12px;line-height:1.6;">
            You can reply directly to this email to continue the conversation.
          </div>
        </div>
      </div>
    </div>
  `;
}
