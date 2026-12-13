"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const couple_controller_1 = require("../controllers/couple.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.get("/profile", auth_middleware_1.authMiddleware, couple_controller_1.getCoupleProfile);
router.put("/relationship-date", auth_middleware_1.authMiddleware, couple_controller_1.updateRelationshipDate);
router.get("/quick-love-messages", auth_middleware_1.authMiddleware, couple_controller_1.getQuickLoveMessages);
router.post("/quick-love-messages", auth_middleware_1.authMiddleware, couple_controller_1.addQuickLoveMessage);
router.delete("/quick-love-messages/:id", auth_middleware_1.authMiddleware, couple_controller_1.deleteQuickLoveMessage);
// Couple+ Settings
router.get("/settings", auth_middleware_1.authMiddleware, couple_controller_1.getCoupleSettings);
router.post("/request-feature", auth_middleware_1.authMiddleware, couple_controller_1.requestFeature);
router.post("/accept-feature", auth_middleware_1.authMiddleware, couple_controller_1.acceptFeature);
router.post("/decline-feature", auth_middleware_1.authMiddleware, couple_controller_1.declineFeature);
router.post("/disable-feature", auth_middleware_1.authMiddleware, couple_controller_1.disableFeature);
// Connection Level
router.get("/connection-level", auth_middleware_1.authMiddleware, couple_controller_1.getConnectionLevel);
router.post("/connection-level", auth_middleware_1.authMiddleware, couple_controller_1.updateConnectionLevel);
// Couple Questions
router.get("/questions", auth_middleware_1.authMiddleware, couple_controller_1.getQuestions);
router.post("/questions/send", auth_middleware_1.authMiddleware, couple_controller_1.sendQuestion);
router.post("/questions/answer", auth_middleware_1.authMiddleware, couple_controller_1.answerQuestion);
// Private Wishlist
router.get("/wishlist", auth_middleware_1.authMiddleware, couple_controller_1.getWishlist);
router.post("/wishlist", auth_middleware_1.authMiddleware, couple_controller_1.addWishlistItem);
router.put("/wishlist/:id", auth_middleware_1.authMiddleware, couple_controller_1.updateWishlistItem);
router.delete("/wishlist/:id", auth_middleware_1.authMiddleware, couple_controller_1.deleteWishlistItem);
// Position Explorer
router.get("/positions", auth_middleware_1.authMiddleware, couple_controller_1.getPositions);
router.post("/positions/:positionId/status", auth_middleware_1.authMiddleware, couple_controller_1.updatePositionStatus);
// Romantic Ideas
router.get("/ideas", auth_middleware_1.authMiddleware, couple_controller_1.getIdeas);
router.post("/ideas/:ideaId/like", auth_middleware_1.authMiddleware, couple_controller_1.toggleIdeaLike);
router.post("/ideas/:ideaId/complete", auth_middleware_1.authMiddleware, couple_controller_1.toggleIdeaComplete);
// Couple Challenges
router.get("/challenges", auth_middleware_1.authMiddleware, couple_controller_1.getChallenges);
router.post("/challenges/:challengeId/complete", auth_middleware_1.authMiddleware, couple_controller_1.toggleChallengeComplete);
// Daily Game Streak
router.get("/streak", auth_middleware_1.authMiddleware, couple_controller_1.getGameStreak);
router.post("/streak/complete", auth_middleware_1.authMiddleware, couple_controller_1.recordGameCompletion);
router.post("/streak/recover", auth_middleware_1.authMiddleware, couple_controller_1.recoverGameStreak);
exports.default = router;
