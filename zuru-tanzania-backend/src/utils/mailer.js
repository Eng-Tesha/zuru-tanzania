const env = require('../config/env');

// Transactional email with a transport chosen by MAIL_TRANSPORT:
//
//   console (default) - logs the message; nothing leaves the machine. Safe for
//                       development and for CI. Password-reset links printed here
//                       are how a developer gets the token.
//   smtp              - nodemailer against SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS.
//   json              - appends to MAIL_OUTBOX_FILE as JSON lines. Used by the
//                       test suite to assert on what would have been sent.
//
// nodemailer is an optional dependency: requiring this module without it
// installed only fails if MAIL_TRANSPORT=smtp is actually selected.
const transportName = process.env.MAIL_TRANSPORT || (env.isProd ? 'json' : 'console');

const render = ({ to, subject, text, html }) => ({ to, subject, text, html });

const transports = {
  console: {
    async send(msg) {
      console.log(`[mail:console] to=${msg.to} subject=${JSON.stringify(msg.subject)}\n${msg.text}`);
      return { id: 'console' };
    },
  },

  json: {
    async send(msg) {
      const fs = require('fs');
      const path = require('path');
      const file = path.resolve(process.env.MAIL_OUTBOX_FILE || 'uploads/mail-outbox.jsonl');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, `${JSON.stringify({ ...render(msg), sentAt: new Date().toISOString() })}\n`);
      return { id: 'json' };
    },
  },

  smtp: {
    async send(msg) {
      let nodemailer;
      try {
        nodemailer = require('nodemailer');
      } catch {
        throw new Error('MAIL_TRANSPORT=smtp requires the "nodemailer" package (npm i nodemailer)');
      }
      if (!transports._smtp) {
        transports._smtp = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        });
      }
      return transports._smtp.sendMail({
        from: process.env.MAIL_FROM || 'Zuru Tanzania <no-reply@zuru.co.tz>',
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      });
    },
  },
};

// Sends one message. Never throws: a notification failure must not roll back or
// fail the booking/payment that triggered it. Returns { ok, id?, error? } so the
// caller can record the outcome.
async function send({ to, subject, text, html }) {
  const transport = transports[transportName] || transports.console;
  if (!to) return { ok: false, error: 'No recipient' };
  try {
    const info = await transport.send({ to, subject, text, html });
    return { ok: true, id: info?.id };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// Base URL for links in emails. Falls back to the API's own public URL so a
// misconfigured MAIL_FROM_URL cannot produce a dead link in a live email.
function linkBase() {
  return (process.env.MAIL_LINK_BASE_URL || env.upload.publicBaseUrl || '').replace(/\/+$/, '');
}

module.exports = { send, linkBase, transportName };