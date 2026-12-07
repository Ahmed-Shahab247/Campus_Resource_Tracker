const Notification = require('../models/Notification');
const { createEmailTransporter, sendEmail } = require('./emailService');

async function notifyUsers(users, { type, title, message, booking, emailSubject }) {
    if (!users.length) return;

    try {
        await Notification.insertMany(users.map(user => ({
            recipient: user._id,
            type,
            title,
            message,
            booking
        })));
    } catch (err) {
        console.error('Could not save booking notifications:', err);
    }

    let transporter;
    try {
        transporter = createEmailTransporter();
    } catch (err) {
        console.error('Could not configure booking notification email:', err);
        return;
    }
    if (!transporter) return;

    void Promise.all(users.map(async user => {
        try {
            await sendEmail(transporter, {
                to: user.email,
                subject: emailSubject,
                text: message
            });
        } catch (err) {
            console.error(`Could not email booking notification to ${user.email}:`, err);
        }
    }));
}

module.exports = { notifyUsers };
