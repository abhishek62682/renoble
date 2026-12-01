import Session from "../model/session-model.js";

export const SESSION_DAYS = 7;
const TOUCH_AFTER = 60 * 1000; // don't write "last active" on every request

export const startSession = (req, user) =>
  Session.create({
    user: user._id,
    userAgent: String(req.header("User-Agent") ?? "").slice(0, 400),
    ip: req.ip || "",
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
  });

/** Returns the live session for a token, or null if it was ended or has expired. */
export const findSession = async (req, id, userId) => {
  if (!id) return null;
  const session = await Session.findOne({ _id: id, user: userId, expiresAt: { $gt: new Date() } });
  if (session && Date.now() - session.lastSeenAt.getTime() > TOUCH_AFTER) {
    await Session.updateOne({ _id: session._id }, { lastSeenAt: new Date(), ip: req.ip || "" });
  }
  return session;
};
