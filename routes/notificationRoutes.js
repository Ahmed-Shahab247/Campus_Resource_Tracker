const express = require('express');
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { verifyToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
    try {
        const notifications = await Notification.find({ recipient: req.user.userId })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        return res.status(200).json(notifications);
    } catch (err) {
        console.error('Error fetching notifications:', err);
        return res.status(500).json({ message: 'Could not load notifications.' });
    }
});

router.patch('/read-all', verifyToken, async (req, res) => {
    try {
        await Notification.updateMany(
            { recipient: req.user.userId, readAt: null },
            { $set: { readAt: new Date() } }
        );
        return res.status(200).json({ message: 'Notifications marked as read.' });
    } catch (err) {
        console.error('Error marking notifications as read:', err);
        return res.status(500).json({ message: 'Could not update notifications.' });
    }
});

router.patch('/:id/read', verifyToken, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: 'A valid notification ID is required.' });
        }

        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipient: req.user.userId, readAt: null },
            { $set: { readAt: new Date() } },
            { new: true }
        );
        if (!notification) {
            return res.status(404).json({ message: 'Unread notification not found.' });
        }
        return res.status(200).json(notification);
    } catch (err) {
        console.error('Error marking notification as read:', err);
        return res.status(500).json({ message: 'Could not update notification.' });
    }
});

module.exports = router;
