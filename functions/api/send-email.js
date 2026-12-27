// Cloudflare Pages Function: /api/send-email
// Handles email submissions using Resend API
// Uses Cloudflare environment variables/bindings:
//   - RESEND_API_KEY (Secret)
//   - RESEND_FROM_EMAIL (e.g. noreply@yourdomain.com)
//   - TO_EMAILS (comma-separated admin recipient emails)
//   - JOIN_DB (D1 Database binding - optional; stores all join form submissions when bound)

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatFromAddress(rawFrom) {
  const trimmed = (rawFrom || '').trim();
  if (!trimmed) {
    return 'IEEE MBITS Student Branch <onboarding@resend.dev>';
  }
  if (trimmed.includes('<') && trimmed.includes('>')) {
    return trimmed;
  }
  return `IEEE MBITS Student Branch <${trimmed}>`;
}

function parseEmailList(rawList, fallback) {
  const source = rawList || fallback || '';
  return source
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
}

async function sendResendEmail(apiKey, payload) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

async function saveJoinRequest(db, { fullName, phone, email, department, semester, message, adminEmailSent, userEmailSent }) {
  if (!db || typeof db.prepare !== 'function') return false;

  try {
    await db
      .prepare(
        'INSERT INTO join_requests (full_name, phone, email, department, semester, message, admin_email_sent, user_email_sent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        String(fullName ?? '').trim(),
        String(phone ?? '').trim(),
        String(email ?? '').trim(),
        String(department ?? 'N/A').trim(),
        String(semester ?? 'N/A').trim(),
        String(message ?? '').trim(),
        adminEmailSent ? 1 : 0,
        userEmailSent ? 1 : 0
      )
      .run();
    return true;
  } catch (err) {
    console.error('D1 join_requests write failed:', err);
    return false;
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    }
  });
}

export async function onRequestPost(context) {
  const corsHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  };

  try {
    const data = await context.request.json();
    const { fullName, phone, email, department, semester, message } = data;

    if (!fullName || !phone || !email) {
      return new Response(
        JSON.stringify({ success: false, error: 'Please fill in all required fields (Full Name, Phone, Email).' }),
        { status: 400, headers: corsHeaders }
      );
    }

    const env = context.env || {};
    const userMessage = message || 'Support request submitted via IEEE MBITS Join Portal.';

    const safeName = escapeHtml(fullName);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone);
    const safeDept = escapeHtml(department || 'N/A');
    const safeSem = escapeHtml(semester || 'N/A');
    const safeMessage = escapeHtml(userMessage);

    // 1. Primary: Resend API (when RESEND_API_KEY is configured in Cloudflare)
    if (env.RESEND_API_KEY) {
      const fromAddress = formatFromAddress(env.RESEND_FROM_EMAIL || env.SENDER_EMAIL);
      const adminEmails = parseEmailList(env.TO_EMAILS || env.ADMIN_EMAILS, 'ieeesbmbits@mbits.ac.in');
      const replyToAdmin = adminEmails[0] || 'ieeesbmbits@mbits.ac.in';

      const adminHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
          <div style="background: #003366; color: #ffffff; padding: 20px 24px;">
            <h2 style="margin: 0; font-size: 18px;">New IEEE SB MBITS Support Request</h2>
          </div>
          <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
              <tr><td style="padding: 8px 0; font-weight: 700; width: 130px;">Full Name:</td><td style="padding: 8px 0;">${safeName}</td></tr>
              <tr><td style="padding: 8px 0; font-weight: 700;">Email:</td><td style="padding: 8px 0;"><a href="mailto:${safeEmail}">${safeEmail}</a></td></tr>
              <tr><td style="padding: 8px 0; font-weight: 700;">Phone:</td><td style="padding: 8px 0;"><a href="tel:${safePhone}">${safePhone}</a></td></tr>
              <tr><td style="padding: 8px 0; font-weight: 700;">Department:</td><td style="padding: 8px 0;">${safeDept}</td></tr>
              <tr><td style="padding: 8px 0; font-weight: 700;">Semester:</td><td style="padding: 8px 0;">${safeSem}</td></tr>
            </table>
            <div style="background: #f8fafc; border-left: 4px solid #005696; padding: 14px 16px; border-radius: 4px;">
              <strong style="display: block; font-size: 12px; color: #005696; text-transform: uppercase; margin-bottom: 6px;">Message / Query</strong>
              <div>${safeMessage}</div>
            </div>
          </div>
        </div>
      `;

      const userHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
          <div style="background: #003366; color: #ffffff; padding: 24px;">
            <h2 style="margin: 0; font-size: 20px;">IEEE SB MBITS</h2>
            <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1; text-transform: uppercase; letter-spacing: 1px;">Support Request Confirmation</p>
          </div>
          <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
            <p style="margin-top: 0;">Dear <strong>${safeName}</strong>,</p>
            <p>Thank you for reaching out to the <strong>IEEE MBITS Student Branch</strong>. Your support request has been received and our team will contact you shortly.</p>
            <table style="width: 100%; border-collapse: collapse; margin: 18px 0; border: 1px solid #e2e8f0;">
              <tr><td style="padding: 8px 12px; background: #f8fafc; font-weight: 700; width: 35%; border-bottom: 1px solid #e2e8f0;">Email</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safeEmail}</td></tr>
              <tr><td style="padding: 8px 12px; background: #f8fafc; font-weight: 700; border-bottom: 1px solid #e2e8f0;">Phone</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safePhone}</td></tr>
              <tr><td style="padding: 8px 12px; background: #f8fafc; font-weight: 700; border-bottom: 1px solid #e2e8f0;">Department</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safeDept}</td></tr>
              <tr><td style="padding: 8px 12px; background: #f8fafc; font-weight: 700;">Semester</td><td style="padding: 8px 12px;">${safeSem}</td></tr>
            </table>
            <div style="background: #f8fafc; border-left: 4px solid #005696; padding: 14px 16px; border-radius: 4px; margin-bottom: 18px;">
              <strong style="display: block; font-size: 12px; color: #005696; text-transform: uppercase; margin-bottom: 6px;">Your Inquiry</strong>
              <div>${safeMessage}</div>
            </div>
            <p style="margin-bottom: 0; font-size: 13px; color: #475569;">If you have any further questions, reply directly to this email or reach us at <a href="mailto:${escapeHtml(replyToAdmin)}" style="color: #005696;">${escapeHtml(replyToAdmin)}</a>.</p>
          </div>
        </div>
      `;

      const [adminRes, userRes] = await Promise.all([
        sendResendEmail(env.RESEND_API_KEY, {
          from: fromAddress,
          to: adminEmails,
          reply_to: email,
          subject: `New IEEE MBITS Support Request - ${fullName}`,
          html: adminHtml
        }),
        sendResendEmail(env.RESEND_API_KEY, {
          from: fromAddress,
          to: [email],
          reply_to: replyToAdmin,
          subject: 'IEEE MBITS Support Request Confirmation',
          html: userHtml
        })
      ]);

      if (!adminRes.ok && !userRes.ok) {
        const savedToDb = await saveJoinRequest(env.JOIN_DB, {
          fullName,
          phone,
          email,
          department: department || 'N/A',
          semester: semester || 'N/A',
          message: userMessage,
          adminEmailSent: false,
          userEmailSent: false
        });
        const errDetail =
          adminRes.body?.message ||
          userRes.body?.message ||
          JSON.stringify(adminRes.body || userRes.body || 'Unknown Resend error');
        console.error('Resend API error:', { adminStatus: adminRes.status, adminBody: adminRes.body, userStatus: userRes.status, userBody: userRes.body });
        return new Response(
          JSON.stringify({
            success: false,
            provider: 'resend',
            savedToDb,
            error: `Resend failed: ${errDetail}`
          }),
          { status: adminRes.status >= 400 ? adminRes.status : 500, headers: corsHeaders }
        );
      }

      if (!adminRes.ok) {
        console.error('Resend admin notification failed:', adminRes.status, adminRes.body);
      }
      if (!userRes.ok) {
        console.error('Resend user confirmation failed:', userRes.status, userRes.body);
      }

      const savedToDb = await saveJoinRequest(env.JOIN_DB, {
        fullName,
        phone,
        email,
        department: department || 'N/A',
        semester: semester || 'N/A',
        message: userMessage,
        adminEmailSent: adminRes.ok,
        userEmailSent: userRes.ok
      });

      const recipientList = adminEmails.join(', ');
      const successMsg = userRes.ok
        ? `Thank you, ${fullName}! Your support request has been submitted and a confirmation email has been sent to ${email}.`
        : `Thank you, ${fullName}! Your support request has been forwarded to ${recipientList}. Our team will reach out to you at ${email} soon.`;

      return new Response(
        JSON.stringify({
          success: true,
          provider: 'resend',
          message: successMsg,
          adminSent: adminRes.ok,
          userSent: userRes.ok,
          savedToDb
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    if (!env.RESEND_API_KEY) {
      const savedToDb = await saveJoinRequest(env.JOIN_DB, {
        fullName,
        phone,
        email,
        department: department || 'N/A',
        semester: semester || 'N/A',
        message: userMessage,
        adminEmailSent: false,
        userEmailSent: false
      });
      return new Response(
        JSON.stringify({
          success: false,
          provider: 'resend',
          savedToDb,
          error: 'Email service is not configured (missing RESEND_API_KEY).'
        }),
        { status: 500, headers: corsHeaders }
      );
    }
  } catch (err) {
    console.error('Cloudflare Pages API error:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 500, headers: corsHeaders }
    );
  }
}
