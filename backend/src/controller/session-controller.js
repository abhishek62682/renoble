import createHttpError from "http-errors";
import Session from "../model/session-model.js";
import { oid, ok } from "../utils/agency.js";

// GET /sessions — every signed-in device (owner only)
export const listSessions = async (req, res) => {
  const rows = await Session.find({ expiresAt: { $gt: new Date() } }).populate("user", "username email role").sort({ lastSeenAt: -1 });
  const data = rows
    .filter((s) => s.user)
    .map((s) => ({
      _id: s._id, user: s.user, userAgent: s.userAgent, ip: s.ip, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt,
      current: String(s._id) === String(req.sessionId),
    }));
  ok(res, data, "Sessions fetched.");
};

// DELETE /sessions/:id — signs that device out
export const endSession = async (req, res) => {
  const id = oid(req.params.id);
  if (id === String(req.sessionId)) throw createHttpError(409, "Use Log out to end your own session.");
  const session = await Session.findByIdAndDelete(id);
  if (!session) throw createHttpError(404, "That device is already signed out.");
  ok(res, { _id: id }, "Device signed out.");
};

// DELETE /sessions — signs out every device except the one asking
export const endOtherSessions = async (req, res) => {
  const { deletedCount } = await Session.deleteMany({ _id: { $ne: req.sessionId } });
  ok(res, { ended: deletedCount }, "Other devices signed out.");
};
