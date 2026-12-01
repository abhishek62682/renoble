import geoip from "geoip-country"; // offline IP-to-country table, includes GeoLite2 data by MaxMind

// GET /api/geo — the visitor's country, used by the website to choose rupee or dollar prices.
export const getCountry = (req, res) => {
  // req.ip is the real visitor address: nginx on this server passes it on (see "trust proxy")
  const country = geoip.lookup(req.ip ?? "")?.country || null;
  res.set("Cache-Control", "no-store").json({ country });
};
