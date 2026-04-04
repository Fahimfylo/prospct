const jwt = require("jsonwebtoken");

const adminMiddleware = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    console.warn("[AdminMiddleware] Authorization token missing in header.");
    return res.status(401).json({ message: "Authorization token missing" });
  }

  const token = authHeader.split(" ")[1]; // Extract token from "Bearer <token>"

  if (!token || token === "undefined" || token === "null" || token === "") {
    console.warn("[AdminMiddleware] Invalid or empty token provided.");
    return res.status(401).json({ message: "Access Denied: Invalid or missing token" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("[AdminMiddleware] Token decoded successfully, role:", decoded.role);

    // ✅ CRITICAL FIX: Enforce that this is an ADMIN token, not a regular user token
    if (decoded.role !== "admin") {
      console.warn("[AdminMiddleware] Forbidden: User role is", decoded.role, "but admin required.");
      return res.status(403).json({ message: "Access Denied: Admin role required" });
    }

    // Attach decoded admin info to the request object
    req.admin = {
      _id: decoded.userId || decoded._id || decoded.id,
      userId: decoded.userId || decoded._id || decoded.id,
      role: decoded.role,
    };

    // Proceed to the next middleware or route handler
    next();
  } catch (error) {
    console.error(error);
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

module.exports = adminMiddleware;
