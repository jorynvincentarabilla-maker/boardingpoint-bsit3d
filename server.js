import express from "express";
import { join } from "node:path";
import listings from "./server/listings.js";
import session from "express-session";
import auth from "./server/auth.js";
const secret = process.env.SESSION_SECRET;
if (!secret || secret.length < 32)
  throw new Error("Use a random SESSION_SECRET of at least 32 characters.");
const app = express();
const publicDir = join(import.meta.dirname, "public");
app.use((req, res, next) => {
  console.log(req.method, req.path);
  next();
});
app.use(express.static(publicDir));
app.use(express.json({ limit: "12kb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(
  "/api",
  session({
    name: "boardingpoint.sid",
    secret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "strict", maxAge: 2 * 60 * 60 * 1000 },
  }),
);
app.use("/api/auth", auth);
app.use("/api/listings", listings);
app.use((req, res) =>
  res.status(404).json({ error: "Page or route not found." }),
);
app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status === 500) console.error(error.message);
  res.status(status).json({
    error: status === 500 ? "Server error." : "Check the request body.",
  });
});
const port = Number(process.env.PORT || 4000);
const server = app.listen(port, "127.0.0.1", () =>
  console.log(`BoardingPoint http://127.0.0.1:${server.address().port}`),
);
