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
    
import bcrypt from "bcrypt";
import { User } from "../models/userModel.js";

export const loginPage = (req, res) => {
  if (req.session.userId) return res.redirect("/dashboard");
  res.render("login", { title: "Login" });
};

export const registerPage = (req, res) => {
  if (req.session.userId) return res.redirect("/dashboard");
  res.render("register", { title: "Register" });
};

export const forgotPasswordPage = (req, res) =>
  res.render("forgotpassword", { title: "Forgot Password" });

export const loginUser = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    req.flash("error_msg", "The provided credentials are incorrect.");
    return res.redirect("/login");
  }
  if (!user.isActive) {
    req.flash("error_msg", "This account has been deactivated.");
    return res.redirect("/login");
  }
  req.session.userId = user.id;
  req.session.role = user.role;
  res.redirect("/dashboard");
};

export const registerUser = async (req, res) => {
  const { name, email, password, password_confirmation } = req.body;
  if (!name || !email || !password) {
    req.flash("error_msg", "All fields are required.");
    return res.redirect("/register");
  }
  if (password.length < 8) {
    req.flash("error_msg", "Password must be at least 8 characters.");
    return res.redirect("/register");
  }
  if (password !== password_confirmation) {
    req.flash("error_msg", "Passwords do not match.");
    return res.redirect("/register");
  }
  const existing = await User.findOne({ where: { email } });
  if (existing) {
    req.flash("error_msg", "That email is already registered.");
    return res.redirect("/register");
  }
  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hashed, role: "staff" });
  req.session.userId = user.id;
  req.session.role = user.role;
  res.redirect("/dashboard");
};

export const logoutUser = (req, res) => {
  req.session.destroy();
  res.redirect("/login");
};
