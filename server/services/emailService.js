const axios = require('axios');
const config = require('../config/env');

function isEmailConfigured() {
  return Boolean(config.brevo.apiKey && config.brevo.email);
}

async function sendMail({ to, subject, html }) {
  if (!isEmailConfigured()) {
    console.warn('[emailService] Brevo API not configured — skipping email to', to);
    return { skipped: true };
  }
  try {
    const { data } = await axios.post(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: { email: config.brevo.email },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      },
      {
        headers: {
          'api-key': config.brevo.apiKey,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );
    return { skipped: false, messageId: data.messageId };
  } catch (err) {
    console.error('[emailService] Brevo send failed:', err.response?.data || err.message);
    return { skipped: true, error: err.message };
  }
}

module.exports = { sendMail, isEmailConfigured };