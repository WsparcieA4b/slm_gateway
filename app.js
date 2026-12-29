import express from "express";
import { HOST, PORT } from './helpers/settings.js'
import { logger } from './logger.js'
import { requestLogger } from './middleware/request-logger.js'
import { notFound, errorHandler } from './middleware/error-handler.js'
import { router } from './routes/index.js'

const app = express();
app.use(requestLogger);
app.use(express.json({ limit: "128kb" }));

// Lokalny token między IMAP workerem a gatewayem
// app.use((req, res, next) => {
//     if (!GATEWAY_TOKEN) return next();
//     if (req.header("authorization") !== `Bearer ${GATEWAY_TOKEN}`) {
//         return res.status(401).json({ error: "Unauthorized" });
//     }
//     next();
// }); 

app.use(router);
app.use(notFound);
app.use(errorHandler);

const server = app.listen(PORT, HOST, (err) => {
    if (err) {
        logger.error(`[SLM-gateway] cannot listen on ${HOST}:${PORT}: ${err.message}`);
        process.exit(1);
    }
    logger.info(`[SLM-gateway] started on http://${HOST}:${PORT}`);
});

// Graceful shutdown: dokoncz trwajace zapytania (pm2 kill_timeout = 35 s)
for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
        logger.info(`[SLM-gateway] ${signal}, shutting down`);
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(1), 30_000).unref();
    });
}
