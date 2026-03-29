const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(401).json({ message: "Authorization token missing" });
  }

  const token = authHeader.split(" ")[1]; // Extract token from "Bearer <token>"

  if (!token || token === "undefined" || token === "null" || token === "") {
    return res.status(401).json({ message: "Access Denied: Invalid or missing token" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // ✅ CRITICAL FIX: Enforce that this is a USER token, not an admin token
    if (decoded.role === "admin") {
      return res.status(403).json({ message: "Access Denied: User token required. Please use user login" });
    }

    // Attach decoded user info to the request object
    req.user = {
      _id: decoded.userId || decoded._id || decoded.id,
      userId: decoded.userId || decoded._id || decoded.id,
      role: decoded.role, // Add other necessary fields
    };

    // Proceed to the next middleware or route handler
    next();
  } catch (error) {
    console.error(error);
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

module.exports = authMiddleware;
