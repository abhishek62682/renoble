import express from "express";
import cors from "cors";
import { config } from "./config/config.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";
import authRouter from "./router/auth-router.js";
import agencyRouter from "./router/agency-router.js";
import { getCountry } from "./controller/geo-controller.js";

const app = express();

app.use(cors({ origin: config.frontendDomainAdmin, credentials: true }));
app.use(express.json());
// Only nginx on this server may report the visitor's address. Trusting every proxy would let
// anyone fake their IP and get around the login attempt limit.
app.set("trust proxy", "loopback");

app.get("/", (req, res) => res.json({ message: true }));
app.use("/api/auth", authRouter);
app.use("/api/profile", authRouter); // /profile + /profile/change-password (see auth-router)
app.use("/api/agency", agencyRouter);
app.get("/api/geo", getCountry); // public

app.use(globalErrorHandler);

export default app;
