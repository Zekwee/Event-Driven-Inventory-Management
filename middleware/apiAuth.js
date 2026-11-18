    /*
    MIT License
    
    Copyright (c) 2025 Christian I. Cabrera || XianFire Framework
    Mindoro State University - Philippines

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
    */

import crypto from "crypto";
import { ApiKey } from "../models/apiKeyModel.js";

// Hash an API key the same way it is stored, so plaintext is never persisted.
export const hashApiKey = (key) =>
  crypto.createHash("sha256").update(String(key)).digest("hex");

// Generates a new key. Returns { key, hash } — key is shown once, hash is stored.
export const generateApiKey = () => {
  const key = "rbk_" + crypto.randomBytes(24).toString("hex");
  return { key, hash: hashApiKey(key) };
};

// Accepts "Authorization: Bearer <key>" or "X-API-Key: <key>".
// Sets req.apiKey (module name) and req.apiRole; rejects with JSON 401.
export const requireApiKey = async (req, res, next) => {
  const header = req.headers.authorization || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
  const key = bearer || req.headers["x-api-key"] || null;
  if (!key) {
    return res.status(401).json({ error: "Missing API key. Send 'Authorization: Bearer <key>'." });
  }
  const apiKey = await ApiKey.findOne({
    where: { keyHash: hashApiKey(key), isActive: true }
  });
  if (!apiKey) {
    return res.status(401).json({ error: "Invalid or revoked API key." });
  }
  apiKey.update({ lastUsedAt: new Date() }).catch(() => {});
  req.apiKey = apiKey;
  req.apiRole = apiKey.role;
  next();
};

// Same role rules as the web UI: writes need admin/manager.
export const requireApiRole = (...roles) => (req, res, next) => {
  if (!req.apiRole || !roles.includes(req.apiRole)) {
    return res.status(403).json({ error: "You do not have permission to perform this action." });
  }
  next();
};
