"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCoupleRoomId = exports.getIO = exports.setIO = void 0;
let io = null;
const setIO = (instance) => {
    io = instance;
};
exports.setIO = setIO;
const getIO = () => {
    return io;
};
exports.getIO = getIO;
/** Deterministic couple room ID */
const getCoupleRoomId = (userId1, userId2) => [userId1.toString(), userId2.toString()].sort().join("-");
exports.getCoupleRoomId = getCoupleRoomId;
