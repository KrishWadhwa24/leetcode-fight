import jwt from "jsonwebtoken";
import { query } from "../config/db.js";

export async function authenticate(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startWith("Bearer ")) {
            return res.status(401).json({ error: "No token provided" });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const result = await query(
            "SELECT id,username,email,elo,wins,losses FROM users WHERE id = $1",
            [decoded.userId]
        );

        if (!result.rows[0]) {
            return res.status(401).json({ error: "User not found" });
        }

        req.user = result.rows[0];
        next();
    } catch (err) {
        return res.status(401).json({ error: "Invalid Token" });
    }
}