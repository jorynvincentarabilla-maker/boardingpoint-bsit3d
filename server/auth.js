import { Router } from "express";
import bcrypt from "bcryptjs";
import { users } from "./database.js";

const router = Router();

export function requireLogin(req, res, next) {
  if (!req.session.user)
    return res.status(401).json({ error: "Please log in first." });
  next();
}

function checkAccount(req, res, next) {
  const { email, password } = req.body || {};
  if (
    typeof email !== "string" ||
    email.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  )
    return res.status(400).json({ error: "Enter a valid email address." });
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 64 ||
    Buffer.byteLength(password) > 72
  )
    return res
      .status(400)
      .json({ error: "Use 8–64 characters, up to 72 bytes." });
  req.account = { email: email.trim().toLowerCase(), password };
  next();
}

function signIn(req, res, next, user, status) {
  req.session.regenerate((error) => {
    if (error) return next(error);
    req.session.user = { id: user._id, email: user.email };
    res.status(status).json(req.session.user);
  });
}

router.post("/register", checkAccount, async (req, res, next) => {
  const { email, password } = req.account;
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await users.insertAsync({ email, passwordHash });
    signIn(req, res, next, user, 201);
  } catch (error) {
    if (error.errorType !== "uniqueViolated") throw error;
    res
      .status(409)
      .json({ error: "This email is registered. Log in instead." });
  }
});

router.post("/login", checkAccount, async (req, res, next) => {
  const { email, password } = req.account;
  const user = await users.findOneAsync({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ error: "Check your email and password." });
  signIn(req, res, next, user, 200);
});

router.get("/me", (req, res) => res.json(req.session.user || null));

router.post("/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("boardingpoint.sid");
    res.status(204).end();
  });
});
export default router;
