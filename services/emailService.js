const nodemailer = require('nodemailer');

function createEmailTransporter() {
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const port = Number(process.env.SMTP_PORT || 587);

    if (!host || !user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
        return null;
    }

    return nodemailer.createTransport({
        host,
        port,
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user, pass }
    });
}

function sendEmail(transporter, { to, subject, text, html }) {
    return transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to,
        subject,
        text,
        ...(html ? { html } : {})
    });
}

module.exports = { createEmailTransporter, sendEmail };
