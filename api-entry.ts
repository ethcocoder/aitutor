import express from "express";
import path from "path";
import { createApp } from "./server/_core/index";

const app = createApp();
const publicDir = path.resolve(process.cwd(), "public");

app.use(express.static(publicDir));
app.get("/404", (_req, res) => res.status(404).sendFile(path.resolve(publicDir, "index.html")));
app.use("*", (_req, res) => res.sendFile(path.resolve(publicDir, "index.html")));

export default app;
