// controllers/planovaniController.js
const xss = require('xss');
const puppeteer = require('puppeteer');

exports.getPlanovani = async (req, res) => {
    try {
        const { planDate } = req.query;
        let queryPlan = req.db('planovani');
        let queryAuta = req.db('planovani_auta');
        
        if (planDate) {
            queryPlan = queryPlan.where({ planDate });
            queryAuta = queryAuta.where({ planDate });
        }
        
        const items = await queryPlan;
        const autaRaw = await queryAuta;
        
        const autaMap = {};
        autaRaw.forEach(a => {
            autaMap[a.username] = {
                carId: a.carId || '',
                vozikId: a.vozikId || '',
                cas_prichodu: a.cas_prichodu || ''
            };
        });

        res.json({ items: items, auta: autaMap });
    } catch (error) {
        if (req.logger) req.logger.error("Chyba:", error);
        res.status(500).json({ chyba: "Nelze načíst plánování." });
    }
};

exports.ulozit = async (req, res) => {
    try {
        const hasUdalost = await req.db.schema.hasColumn('planovani', 'udalostId');
        if (!hasUdalost) {
            await req.db.schema.alterTable('planovani', t => t.integer('udalostId').nullable());
        }

        const { planDate, items, auta } = req.body;
        
        await req.db('planovani').where({ planDate }).del();
        await req.db('planovani_auta').where({ planDate }).del();
        
        if (items && items.length > 0) {
            const toInsertPlan = items.map(item => ({
                orderId: item.orderId || null,
                udalostId: item.udalostId || null,
                planDate: planDate,
                zona: item.zona,
                slot: item.slot,
                username: item.username
            }));
            await req.db('planovani').insert(toInsertPlan);
        }

        let toInsertAuta = [];
        if (auta) {
            for (const [username, data] of Object.entries(auta)) {
                if (data.carId || data.vozikId || data.cas_prichodu) {
                    toInsertAuta.push({ 
                        planDate, 
                        username, 
                        carId: data.carId || '',
                        vozikId: data.vozikId || '',
                        cas_prichodu: data.cas_prichodu || ''
                    });
                }
            }
        }
        if (toInsertAuta.length > 0) {
            await req.db('planovani_auta').insert(toInsertAuta);
        }
        
        res.json({ uspech: true });
    } catch (error) {
        if (req.logger) req.logger.error("Chyba při ukládání plánování:", error);
        res.status(500).json({ chyba: "Chyba při ukládání plánování." });
    }
};

exports.htmlToPdf = async (req, res) => {
    let browser = null;
    try {
        const { html } = req.body;
        browser = await puppeteer.launch({ 
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] 
        });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        
        // Vygenerování PDF na šířku (landscape: true) s tenkými okraji, aby se vešlo co nejvíc dat
        const pdfBuffer = await page.pdf({ 
            format: 'A4', 
            landscape: true, 
            printBackground: true,
            margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' }
        });
        
        res.set({ 
            'Content-Type': 'application/pdf', 
            'Content-Disposition': `attachment; filename="Denni_Plan.pdf"` 
        });
        res.send(pdfBuffer);
    } catch (err) {
        if (req.logger) req.logger.error("Chyba při PDF generování:", err);
        res.status(500).json({ chyba: 'Chyba při generování PDF' });
    } finally {
        if (browser) await browser.close();
    }
};