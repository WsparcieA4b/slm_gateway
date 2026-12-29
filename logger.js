import path from 'node:path';
import winston from 'winston';

const { createLogger, format, transports } = winston;
const { label, timestamp, simple, colorize, printf, prettyPrint, splat } = format || {}
export const logger = createLogger({
    level: 'debug',
    format: format.combine(
        //colorize({ all: true, colors: { info: 'green', debug: 'cyan', warn: 'yellow', error: 'red' } }),  // wymusza kolory),
        //label({ label: '[KSEFAPI]' }),
        timestamp(),
        simple(),
        // prettyPrint(),  //daje JSON./..
        splat(),        //nie widac efektu
        printf(({ level, message }) => `${level}: ${message}`),
        format.errors({ stack: true, prettyPrint: true }),
    ),
    transports: [
        new transports.Console({
            forceConsole: true,
            format: format.combine(
                format.colorize({ all: true }),
                format.prettyPrint({ depth: 10, colorize: true }),  // <--- TO JEST KLUCZOWE
                format.simple()
            )
        }),
        new transports.File({
            // sciezka absolutna - inaczej plik ladowalby w cwd procesu (pm2!), a nie w katalogu api
            filename: path.join(import.meta.dirname, 'logs', 'combined.log'),
            maxsize: 10 * 1024 * 1024,   // 10 MB na plik
            maxFiles: 5,                 // rotacja: combined.log, combined1.log ... combined4.log
            tailable: true,
            format: format.combine(
                format.timestamp(),
                format.printf(({ level, message, timestamp, stack }) =>
                    `${timestamp} ${level}: ${stack || message}`)
            )
        }),
    ],
    exitOnError: false // don't crush no error
});
logger.debug('WINSTON Logger initiated!');

if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: winston.format.simple()
    }));
}

