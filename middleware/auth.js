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

import { User } from "../models/userModel.js";

export const requireAuth = async (req, res, next) => {
  if (!req.session.userId) return res.redirect("/login");
  const user = await User.findByPk(req.session.userId);
  if (!user || !user.isActive) {
    req.session.userId = null;
    req.session.role = null;
    return res.redirect("/login");
  }
  req.user = user;
  res.locals.currentUser = user.get({ plain: true });
  res.locals.canManage = user.role === "admin" || user.role === "manager";
  res.locals.isAdmin = user.role === "admin";
  next();
};

export const requireRole = (...roles) => async (req, res, next) => {
  const user = req.session.userId ? await User.findByPk(req.session.userId) : null;
  if (!user || !roles.includes(user.role))
    return res.status(403).send("You do not have permission to perform this action.");
  req.user = user;
  res.locals.currentUser = user.get({ plain: true });
  res.locals.canManage = user.role === "admin" || user.role === "manager";
  res.locals.isAdmin = user.role === "admin";
  next();
};
