import express from "express";
import cors from "cors";
const app = express();
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/userRoutes.js";
import cookieParser from "cookie-parser";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import requestRoutes from "./routes/request.js";
import conversationRoutes from "./routes/conversation.js";
import messageRoutes from "./routes/message.js";


app.set("trust proxy", 1);

app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
    credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
    return res.status(200).json({ status: "ok" });
});


app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/requests", requestRoutes);
app.use("/api/v1/conversations", conversationRoutes);
app.use("/api/v1/messages", messageRoutes);

app.use(errorMiddleware);

const port = Number(process.env.PORT) || 3001;

app.listen(port, () => {
    console.log(`Http-backend running at ${port}`);
});


