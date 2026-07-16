// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const https = require('https'); 
const http = require('http'); // PŘESUNUTO NAHORU
const { Server } = require('socket.io'); // PŘIDÁNO: Socket.io pro real-time synchronizaci
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const winston = require('winston');
const path = require('path');
const fs = require('fs');
const cron = require('node-cron');
const rateLimit = require('express-rate-limit');
const webpush = require('web-push');
const compression = require('compression'); 
const Sentry = require("@sentry/node"); 
const routes = require('./routes/index'); 
const db = require('./config/db'); 
const { authenticateToken, authorizeRoles } = require('./middlewares/authMiddleware');

const app = express();

Sentry.init({
    dsn: process.env.SENTRY_DSN || "", 
    tracesSampleRate: 1.0,
});

app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = [
    process.env.FRONTEND_URL,
    process.env.RAFTY_API_URL
].filter(Boolean); 

app.use(cors({
    origin: function(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.indexOf(origin) === -1 && process.env.NODE_ENV === 'production') {
            const msg = 'Politika CORS neumožňuje přístup z této adresy.';
            return callback(new Error(msg), false);
        }
        return callback(null, true);
    },
    credentials: true 
}));

app.use(compression({
    filter: (req, res) => {
        const accept = req.headers['accept'] || '';
        if (accept.includes('text/event-stream')) {
            return false;
        }
        return compression.filter(req, res);
    }
}));

app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
});

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.simple(),
    transports: [new winston.transports.Console()]
});

let server;
let io; // PŘIDÁNO: Proměnná pro Socket.io

if (process.env.NODE_ENV === 'production') {
    try {
        const options = {
            key: fs.readFileSync(path.join(__dirname, 'certs', 'privkey.pem')),
            cert: fs.readFileSync(path.join(__dirname, 'certs', 'fullchain.pem'))
        };
        server = https.createServer(options, app);
        io = new Server(server, { cors: { origin: "*" } }); // PŘIDÁNO
        logger.info('🔒 HTTPS server úspěšně inicializován s certifikáty.');
    } catch (err) {
        logger.error("🛑 [CRITICAL] Nepodařilo se načíst SSL certifikáty ze složky 'certs'. Server nelze spustit v HTTPS režimu.", err);
        process.exit(1);
    }
} else {
    server = http.createServer(app);
    io = new Server(server, { cors: { origin: "*" } }); // PŘIDÁNO
    logger.info('🔓 HTTP server inicializován (Vývojový režim).');
}

app.set('io', io); // PŘIDÁNO: Zpřístupníme io instanci i do kontrolerů, kdyby bylo někdy potřeba

// PŘIDÁNO: GLOBÁLNÍ MIDDLEWARE PRO REAKTIVITU
// Zachytí všechny úspěšné POST/PUT/DELETE požadavky a upozorní frontend na změnu
app.use('/api', (req, res, next) => {
    res.on('finish', () => {
        if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method) && res.statusCode >= 200 && res.statusCode < 300) {
            io.emit('data_changed');
        }
    });
    next();
});

if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    logger.error("🛑 [CRITICAL SECURITY FATAL] Chybí VAPID_PUBLIC_KEY nebo VAPID_PRIVATE_KEY v souboru .env! Push notifikace nebudou funkční.");
    process.exit(1);
}

const vapidDetails = {
    subject: 'mailto:admin@kolobezky-klet.cz',
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY
};

webpush.setVapidDetails(vapidDetails.subject, vapidDetails.publicKey, vapidDetails.privateKey);

let pushSubscriptions = []; 

global.sendWebPush = (payload, targetRole = null, targetUser = null) => {
    let targets = pushSubscriptions;
    
    if (targetRole) targets = targets.filter(t => t.role === targetRole);
    if (targetUser) targets = targets.filter(t => t.user === targetUser);

    if (targets.length === 0) return;

    targets.forEach((target) => {
        webpush.sendNotification(target.subscription, JSON.stringify(payload), {
            vapidDetails: vapidDetails,
            TTL: 86400 
        }).catch(e => {
            if (e.statusCode === 410 || e.statusCode === 404) {
                pushSubscriptions = pushSubscriptions.filter(s => s.subscription.endpoint !== target.subscription.endpoint);
            }
        });
    });
};

app.use(helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            "default-src": ["'self'", "https:"],
            "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https:", "https://cdn.jsdelivr.net"],
            "script-src-attr": ["'unsafe-inline'"], 
            "style-src": ["'self'", "'unsafe-inline'", "https:"],
            "font-src": ["'self'", "data:", "https:"],
            "img-src": ["'self'", "data:", "blob:", "https:"], 
            "media-src": ["'self'", "https:", "blob:"],
            "connect-src": ["'self'", "https:", "wss:"], // Přidáno "wss:" pro WebSockets
            "frame-src": ["'self'", "https:"], 
            "worker-src": ["'self'", "blob:", "https:"],
            "child-src": ["'self'", "blob:", "https:"],
            "object-src": ["'none'"]
        }
    },
    crossOriginEmbedderPolicy: false, 
    crossOriginOpenerPolicy: false, 
    crossOriginResourcePolicy: false, 
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'sameorigin' }, 
    hidePoweredBy: true,
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    ieNoOpen: true,
    noSniff: true,
    xssFilter: true
}));

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 5000, 
    message: { uspech: false, chyba: "Z bezpečnostních důvodů bylo připojení vaší IP adresy na 15 minut dočasně omezeno." }
});
app.use('/api', apiLimiter);

app.use(cookieParser());
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cors({ origin: true, credentials: true }));

function setupDatabaseBackups() {
    let isBackupRunning = false;
    
    cron.schedule('0 2 * * *', async () => {
        if (isBackupRunning) {
            logger.warn('[ZÁLOHA] ⚠️ Předchozí zálohování ještě probíhá, přeskakuji...');
            return;
        }
        
        isBackupRunning = true;
        try {
            const dbFileName = 'kolobezky_krumlov.db';
            const dbPath = path.join(__dirname, dbFileName);
            const backupDir = path.join(__dirname, 'backups');

            if (!fs.existsSync(backupDir)) {
                fs.mkdirSync(backupDir, { recursive: true });
            }

            const dateStr = new Date().toISOString().split('T')[0];
            const backupPath = path.join(backupDir, `backup_${dateStr}.db`);

            await fs.promises.copyFile(dbPath, backupPath);
            logger.info(`[ZÁLOHA] ✅ Databáze úspěšně zazálohována do: ${backupPath}`);

            // Vymazání starých záloh (starších než 14 dní)
            const files = await fs.promises.readdir(backupDir);
            for (const file of files) {
                const filePath = path.join(backupDir, file);
                const stat = await fs.promises.stat(filePath);
                const daysOld = (Date.now() - stat.mtime.getTime()) / (1000 * 60 * 60 * 24);
                if (daysOld > 14) {
                    await fs.promises.unlink(filePath);
                    logger.info(`[ZÁLOHA] Smazána stará záloha: ${file}`);
                }
            }
        } catch (err) {
            logger.error(`[ZÁLOHA] ❌ Chyba při automatickém zálohování: ${err.message}`);
            Sentry.captureException(err);
        } finally {
            isBackupRunning = false;
        }
    });
}

app.use(express.static(path.join(__dirname, '..', 'public')));

app.use((req, res, next) => {
    req.db = db;
    req.logger = logger;
    next();
});

app.get('/api/push/public-key', (req, res) => {
    res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

app.post('/api/push/subscribe', (req, res) => {
    const { subscription, role, user } = req.body;
    if (!subscription) return res.status(400).json({});

    pushSubscriptions = pushSubscriptions.filter(s => s.subscription.endpoint !== subscription.endpoint);
    pushSubscriptions.push({ subscription, role, user });
    logger.info(`📱 Zařízení (${role} - ${user}) připraveno na notifikace.`);
    
    res.status(201).json({});
});

// RYCHLÉ ENDPOINTY PRO NOVÉ FUNKCE (Auta, Vozíky a Vlastní události)
app.get('/api/vozovy-park', authenticateToken, async (req, res) => {
    const data = await req.db('vozovy_park').where({aktivni: true});
    res.json(data);
});
app.post('/api/vozovy-park', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    const [id] = await req.db('vozovy_park').insert(req.body);
    res.json({uspech: true, id});
});
app.put('/api/vozovy-park/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    await req.db('vozovy_park').where({id: req.params.id}).update(req.body);
    res.json({uspech: true});
});
app.delete('/api/vozovy-park/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    await req.db('vozovy_park').where({id: req.params.id}).update({aktivni: false});
    res.json({uspech: true});
});

app.get('/api/vlastni-udalosti', authenticateToken, async (req, res) => {
    const data = await req.db('vlastni_udalosti').where({ datum: req.query.datum });
    res.json(data);
});
app.post('/api/vlastni-udalosti', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    const [id] = await req.db('vlastni_udalosti').insert(req.body);
    res.json({uspech: true, id});
});
app.delete('/api/vlastni-udalosti/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    await req.db('vlastni_udalosti').where({id: req.params.id}).del();
    res.json({uspech: true});
});

app.use('/api', routes);

app.get('/login.html', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

Sentry.setupExpressErrorHandler(app);

app.use('/api', (req, res) => {
    res.status(404).json({ chyba: 'Požadovaný API endpoint neexistuje.' });
});

let isAutoStornoRunning = false;
cron.schedule('*/5 * * * *', async () => {
    if (isAutoStornoRunning) return;
    isAutoStornoRunning = true;

    try {
        const cutoff = Date.now() - (5 * 60 * 1000); 
        
        const toMove = await db('rezervace')
            .leftJoin('historie', 'rezervace.id', 'historie.orderId')
            .whereIn('rezervace.stav_potvrzeni', ['Zamítnuto', 'Zrušeno'])
            .whereNotNull('rezervace.zamitnuto_kdy')
            .where('rezervace.zamitnuto_kdy', '<', cutoff)
            .whereNull('historie.orderId') 
            .select('rezervace.*');
        
        if (toMove.length > 0) {
            logger.info(`[NODE-CRON] Přesouvám ${toMove.length} stornovaných rezervací do historie...`);
            
            const batchData = toMove.map(order => ({
                orderId: order.id,
                kody_kolobezek: 'Storno - Nevydáno',
                vratil_kdo: 'Systém (Auto-Storno)'
            }));

            try {
                await db.transaction(async (trx) => {
                    const chunkSize = 50;
                    for (let i = 0; i < batchData.length; i += chunkSize) {
                        await trx('historie').insert(batchData.slice(i, i + chunkSize));
                        // Umožníme event loopu zpracovat ostatní požadavky
                        await new Promise(resolve => setImmediate(resolve));
                    }
                });
                logger.info(`[NODE-CRON] ✅ Hromadný přesun úspěšně dokončen.`);
                io.emit('data_changed');
            } catch (txErr) {
                logger.error('[NODE-CRON] Chyba v transakci:', txErr.message);
                Sentry.captureException(txErr);
            }
        }
    } catch (e) {
        logger.error('[NODE-CRON] Chyba v rutině Auto-Storna:', e.message);
        Sentry.captureException(e);
    } finally {
        isAutoStornoRunning = false;
    }
});

async function patchDatabaseSchema() {
    try {
        const hasCol = await db.schema.hasColumn('rezervace', 'zamitnuto_kdy');
        if (!hasCol) await db.schema.alterTable('rezervace', t => t.bigInteger('zamitnuto_kdy').nullable());
        
        const hasUpdated = await db.schema.hasColumn('uzivatele', 'updated_at');
        if (!hasUpdated) await db.schema.alterTable('uzivatele', t => t.timestamps(true, true));

        const hasCas = await db.schema.hasColumn('rezervace', 'cas');
        if (!hasCas) {
            await db.schema.alterTable('rezervace', t => t.string('cas').nullable());
        }

        const hasUpraveno = await db.schema.hasColumn('rezervace', 'upraveno_kdy');
        if (!hasUpraveno) {
            await db.schema.alterTable('rezervace', t => t.string('upraveno_kdy').nullable());
        }

        const hasMatrix = await db.schema.hasTable('matice_stavy');
        if (!hasMatrix) {
            await db.schema.createTable('matice_stavy', t => {
                t.increments('id').primary();
                t.string('qr_kod').notNullable();
                t.string('datum').notNullable();
                t.string('stav').notNullable();
                t.unique(['qr_kod', 'datum']); 
            });
        }

        const hasNaklady = await db.schema.hasTable('ucetnictvi_naklady');
        if (!hasNaklady) {
            await db.schema.createTable('ucetnictvi_naklady', t => {
                t.increments('id').primary();
                t.date('datum').notNullable();
                t.string('typ_nakladu').notNullable(); 
                t.string('kategorie').notNullable(); 
                t.integer('castka').notNullable();
                t.string('popis').nullable();
                t.string('zadal_kdo').nullable();
                t.timestamps(true, true);
                t.string('stredisko').nullable();
                t.date('datum_zdpp').nullable();
                t.date('datum_splatnosti').nullable();
                t.string('zpusob_uhrady').nullable();
                t.string('vs').nullable();
                t.string('priloha').nullable();
            });
        }

        const hasVozovyPark = await db.schema.hasTable('vozovy_park');
        if (!hasVozovyPark) {
            await db.schema.createTable('vozovy_park', t => {
                t.increments('id').primary();
                t.string('nazev').notNullable();
                t.string('typ').notNullable(); // auto | vozik
                t.boolean('aktivni').defaultTo(true);
            });
            await db('vozovy_park').insert([
                {nazev: 'Ford Transit (Dodávka)', typ: 'auto'},
                {nazev: 'Renault Master (Dodávka)', typ: 'auto'},
                {nazev: 'VW Transporter (Dodávka)', typ: 'auto'},
                {nazev: 'Vozík 1 (Koloběžky)', typ: 'vozik'},
                {nazev: 'Vozík 2 (Koloběžky)', typ: 'vozik'}
            ]);
            logger.info('🛠️ DB Patch: Vytvořena tabulka "vozovy_park".');
        }

        const hasVlastniUdalosti = await db.schema.hasTable('vlastni_udalosti');
        if (!hasVlastniUdalosti) {
            await db.schema.createTable('vlastni_udalosti', t => {
                t.increments('id').primary();
                t.string('nazev').notNullable();
                t.string('datum').notNullable();
                t.string('cas').nullable();
                t.text('poznamka').nullable();
                t.boolean('vyvoz').defaultTo(false);
                t.integer('vyvoz_osob').defaultTo(0);
                t.string('stav').defaultTo('Naplánováno');
            });
            logger.info('🛠️ DB Patch: Vytvořena tabulka "vlastni_udalosti".');
        }

        const hasVozikCol = await db.schema.hasColumn('planovani_auta', 'vozikId');
        if (!hasVozikCol) {
            await db.schema.alterTable('planovani_auta', t => t.string('vozikId').nullable());
            await db.schema.alterTable('planovani_auta', t => t.string('cas_prichodu').nullable());
            logger.info('🛠️ DB Patch: Přidány sloupce vozikId a cas_prichodu do "planovani_auta".');
        }

    } catch(e) {
        logger.error('Chyba při DB patchi:', e);
    }
}

async function startServer() {
    try {
        await db.migrate.latest();
        await db.seed.run();
        
        setupDatabaseBackups();
        await patchDatabaseSchema();

        const PORT = Number(process.env.PORT) || 4000;

        await new Promise((resolve, reject) => {
            server.once('error', (err) => {
                reject(err);
            });
            server.listen(PORT, () => {
                server.removeAllListeners('error');
                logger.info(`🚀 Server úspěšně nastartován. Naslouchá na portu ${PORT}`);
                resolve();
            });
        });
    } catch (err) {
        logger.error(`❌ Kritická chyba: ${err.message}`);
        Sentry.captureException(err);
        process.exit(1);
    }
}

async function gracefulShutdown(signal) {
    logger.info(`\n🛑 Přijat signál ${signal}. Zahajuji bezpečné ukončení serveru...`);
    
    setTimeout(() => {
        logger.error('⚠️ Časový limit pro bezpečné ukončení vypršel. Vynucuji tvrdé vypnutí!');
        process.exit(1);
    }, 10000);

    if (server) {
        if (server.closeAllConnections) {
            server.closeAllConnections();
        }

        server.close(async () => {
            logger.info('✅ HTTP(S) server ukončil přijímání nových spojení a stávající byla odpojena.');
            try {
                await db.destroy();
                logger.info('✅ Databázová spojení úspěšně uzavřena.');
                process.exit(0);
            } catch (err) {
                logger.error('❌ Chyba při zavírání databáze:', err);
                process.exit(1);
            }
        });
    } else {
        process.exit(0);
    }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();