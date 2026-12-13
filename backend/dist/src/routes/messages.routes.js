"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const messages_controller_1 = require("../controllers/messages.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const uploadMiddleware_1 = require("../middleware/uploadMiddleware");
const router = (0, express_1.Router)();
// NOTE: /search and other static-first subroutes must be declared before parameters to avoid conflicts
router.get('/search', auth_middleware_1.authMiddleware, messages_controller_1.searchMessages);
router.get('/pinned/:partnerId', auth_middleware_1.authMiddleware, messages_controller_1.getPinnedMessages);
router.get('/saved/:partnerId', auth_middleware_1.authMiddleware, messages_controller_1.getSavedMessages);
router.get('/unread/:partnerId', auth_middleware_1.authMiddleware, messages_controller_1.getUnreadCount);
router.get('/:partnerId', auth_middleware_1.authMiddleware, messages_controller_1.getMessages);
router.post('/', auth_middleware_1.authMiddleware, messages_controller_1.createMessage);
router.patch('/:partnerId/read', auth_middleware_1.authMiddleware, messages_controller_1.markMessagesRead);
router.delete('/:messageId', auth_middleware_1.authMiddleware, messages_controller_1.deleteMessage);
router.post('/:messageId/reaction', auth_middleware_1.authMiddleware, messages_controller_1.addReaction);
router.post('/media', auth_middleware_1.authMiddleware, uploadMiddleware_1.upload.single('file'), messages_controller_1.uploadMediaMessage);
// Pinned / Saved / View-Once / Editing / Forwarding / Delete for me routes
router.post('/pin/:messageId', auth_middleware_1.authMiddleware, messages_controller_1.pinMessage);
router.delete('/pin/:messageId', auth_middleware_1.authMiddleware, messages_controller_1.unpinMessage);
router.post('/save/:messageId', auth_middleware_1.authMiddleware, messages_controller_1.saveMessage);
router.delete('/save/:messageId', auth_middleware_1.authMiddleware, messages_controller_1.unsaveMessage);
router.post('/:messageId/view-once', auth_middleware_1.authMiddleware, messages_controller_1.markViewOnceViewed);
router.post('/:messageId/save-in-chat', auth_middleware_1.authMiddleware, messages_controller_1.saveInChat);
router.put('/:messageId', auth_middleware_1.authMiddleware, messages_controller_1.editMessage);
router.post('/:messageId/delete-for-me', auth_middleware_1.authMiddleware, messages_controller_1.deleteMessageForMe);
router.post('/:messageId/forward', auth_middleware_1.authMiddleware, messages_controller_1.forwardMessage);
exports.default = router;
