const crypto = require("crypto");

const DEFAULT_ADMIN_PASSWORD = "bloomstar-admin";
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
}

function getTokenSecret() {
  return process.env.ADMIN_TOKEN_SECRET || EPHEMERAL_SECRET;
}

function verifyPassword(inputPassword) {
  const expected = Buffer.from(getAdminPassword(), "utf8");
  const provided = Buffer.from(String(inputPassword || ""), "utf8");
  if (expected.length !== provided.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, provided);
}

function signAdminToken() {
  const payload = {
    role: "admin",
    exp: Date.now() + 24 * 60 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getTokenSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return false;
  }
  const [encoded, providedSig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(encoded)
    .digest("base64url");

  const sigBufA = Buffer.from(providedSig, "utf8");
  const sigBufB = Buffer.from(expectedSig, "utf8");
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return payload.role === "admin" && Number(payload.exp) > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ error: "Admin authentication required. Please sign in again." });
  }
  next();
}

module.exports = {
  verifyPassword,
  signAdminToken,
  requireAdmin
};
