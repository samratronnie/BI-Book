import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(currentDir, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const port = Number(process.env.PORT) || 3000;

const DEFAULT_RECIPIENT_EMAIL = 'bibookpresspublication@gmail.com';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFERENCE_ID_PATTERN = /^BIB-[0-9]{6}$/;

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const contactRateMap = new Map();

function stripHeaderBreaks(value) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isRateLimited(ip) {
  const now = Date.now();
  const key = ip || 'unknown';
  const entries = (contactRateMap.get(key) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (entries.length >= RATE_LIMIT_MAX_REQUESTS) {
    contactRateMap.set(key, entries);
    return true;
  }

  entries.push(now);
  contactRateMap.set(key, entries);

  // Prevent unbounded memory growth from stale IPs
  if (contactRateMap.size > 500) {
    for (const [entryIp, timestamps] of contactRateMap.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        contactRateMap.delete(entryIp);
      } else {
        contactRateMap.set(entryIp, fresh);
      }
    }
  }
  return false;
}

function validateContactBody(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid request body.' };
  }

  const referenceId =
    typeof body.referenceId === 'string' && REFERENCE_ID_PATTERN.test(body.referenceId.trim())
      ? body.referenceId.trim()
      : `BIB-${Math.floor(100000 + Math.random() * 900000)}`;
  const fullName = typeof body.fullName === 'string' ? stripHeaderBreaks(body.fullName) : '';
  const email = typeof body.email === 'string' ? stripHeaderBreaks(body.email) : '';
  const subject = typeof body.subject === 'string' ? stripHeaderBreaks(body.subject) : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (fullName.length < 2 || fullName.length > 100) {
    return { valid: false, error: 'Full name must be between 2 and 100 characters.' };
  }
  if (email.length > 150 || !EMAIL_PATTERN.test(email)) {
    return { valid: false, error: 'Please provide a valid email address.' };
  }
  if (subject.length < 3 || subject.length > 160) {
    return { valid: false, error: 'Subject must be between 3 and 160 characters.' };
  }
  if (message.length < 10 || message.length > 2000) {
    return { valid: false, error: 'Message must be between 10 and 2000 characters.' };
  }

  return {
    valid: true,
    data: { referenceId, fullName, email, subject, message },
  };
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  if (!host || !user || !pass) {
    return null;
  }
  const parsedPort = Number(process.env.SMTP_PORT) || 587;
  const secure =
    process.env.SMTP_SECURE === 'true' ||
    process.env.SMTP_SECURE === '1' ||
    parsedPort === 465;
  const from = stripHeaderBreaks(process.env.SMTP_FROM || '') || user;
  const rawRecipient = stripHeaderBreaks(process.env.CONTACT_RECIPIENT_EMAIL || '');
  const to = EMAIL_PATTERN.test(rawRecipient) ? rawRecipient : DEFAULT_RECIPIENT_EMAIL;

  return { host, port: parsedPort, secure, user, pass, from, to };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.post('/api/contact', async (req, res) => {
  if (isRateLimited(req.ip)) {
    res.status(429).json({
      ok: false,
      emailSent: false,
      code: 'RATE_LIMITED',
      error: 'Too many messages sent recently. Please wait a few minutes and try again.',
    });
    return;
  }

  const parsed = validateContactBody(req.body);
  if (!parsed.valid) {
    res.status(400).json({
      ok: false,
      emailSent: false,
      code: 'VALIDATION_ERROR',
      error: parsed.error,
    });
    return;
  }

  const smtp = getSmtpConfig();
  if (!smtp) {
    res.status(202).json({
      ok: true,
      emailSent: false,
      code: 'SMTP_NOT_CONFIGURED',
    });
    return;
  }

  const { referenceId, fullName, email, subject, message } = parsed.data;
  const mailSubject = `[BI Book Inquiry ${referenceId}] ${subject}`;
  const textBody = [
    'New reader inquiry received via the BI Book website.',
    '',
    `Reference: ${referenceId}`,
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Subject: ${subject}`,
    '',
    'Message:',
    message,
  ].join('\n');

  const htmlBody = [
    '<div style="font-family: Arial, sans-serif; color: #0F172A; line-height: 1.6;">',
    '<h2 style="margin: 0 0 12px;">New BI Book Website Inquiry</h2>',
    `<p style="margin: 4px 0;"><strong>Reference:</strong> ${escapeHtml(referenceId)}</p>`,
    `<p style="margin: 4px 0;"><strong>Name:</strong> ${escapeHtml(fullName)}</p>`,
    `<p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(email)}</p>`,
    `<p style="margin: 4px 0;"><strong>Subject:</strong> ${escapeHtml(subject)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #CBD5E1; margin: 16px 0;" />',
    `<p style="white-space: pre-wrap; margin: 0;">${escapeHtml(message)}</p>`,
    '</div>',
  ].join('');

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    await transporter.sendMail({
      from: smtp.from,
      to: smtp.to,
      replyTo: email,
      subject: mailSubject,
      text: textBody,
      html: htmlBody,
    });

    res.status(200).json({
      ok: true,
      emailSent: true,
      referenceId,
    });
  } catch (err) {
    console.error('Contact SMTP delivery failed:', err instanceof Error ? err.message : 'Unknown error');
    res.status(502).json({
      ok: false,
      emailSent: false,
      code: 'SMTP_DELIVERY_FAILED',
      error: 'Unable to send email right now. You can use the direct email option below.',
    });
  }
});

app.use(
  express.static(distDir, {
    index: 'index.html',
    maxAge: '1h',
  }),
);

// SPA fallback for client-side routes
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }
  if (!fs.existsSync(indexHtmlPath)) {
    res.status(500).send('Build output not found. Run "npm run build" first.');
    return;
  }
  res.sendFile(indexHtmlPath);
});

app.listen(port, '0.0.0.0', () => {
  console.log(`BI Book server listening on port ${port}`);
});
