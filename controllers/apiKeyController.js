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

import { ApiKey } from "../models/index.js";
import { generateApiKey } from "../middleware/apiAuth.js";
import { formatDateTime, statusBadge } from "./helpers.js";

const ROLES = ["admin", "manager", "staff"].map((r) => ({ value: r, selected: r === "staff" }));

const keyRows = (keys) => keys.map((k) => ({
  id: k.id,
  moduleName: k.moduleName,
  role: k.role,
  isActive: k.isActive,
  statusBadge: statusBadge(k.isActive ? "approved" : "cancelled"),
  statusText: k.isActive ? "Active" : "Revoked",
  lastUsedText: k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "Never",
  createdText: formatDateTime(k.createdAt)
}));

export const apiKeyList = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const keys = await ApiKey.findAll({ order: [["createdAt", "DESC"]] });
  res.render("api-keys/index", {
    title: "API Keys",
    roles: ROLES,
    keys: keyRows(keys)
  });
};

export const createApiKey = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const moduleName = (req.body.module_name || "").trim();
  const role = ROLES.map((r) => r.value).includes(req.body.role) ? req.body.role : "staff";
  if (!moduleName) {
    req.flash("error_msg", "Module name is required.");
    return res.redirect("/api-keys");
  }
  const { key, hash } = generateApiKey();
  await ApiKey.create({ moduleName, keyHash: hash, role, isActive: true });

  const keys = await ApiKey.findAll({ order: [["createdAt", "DESC"]] });
  res.render("api-keys/index", {
    title: "API Keys",
    roles: ROLES,
    generatedKey: key,
    generatedModule: moduleName,
    keys: keyRows(keys)
  });
};

export const revokeApiKey = async (req, res) => {
  const key = await ApiKey.findByPk(req.params.id);
  if (key) await key.update({ isActive: false });
  req.flash("success_msg", "API key revoked.");
  res.redirect("/api-keys");
};
