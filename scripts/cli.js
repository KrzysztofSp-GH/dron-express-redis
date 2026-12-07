const readline = require('readline');
const redis = require('../db/redis');
const { podzielLinie } = require('./parser');
const formatuj = require('./formatuj');

async function wykonaj(linia) {
    const args = podzielLinie(linia);
    if (args.length === 0) return;
    try {
        console.log(formatuj(await redis.call(...args)));
    } catch (err) {
        console.log(`(error) ${err.message}`);
    }
}

(async () => {
    const jednoPolecenie = process.argv.slice(2);
    if (jednoPolecenie.length > 0) {
        const linia = jednoPolecenie.length === 1
            ? jednoPolecenie[0]
            : jednoPolecenie.map(a => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
        await wykonaj(linia);
        redis.disconnect();
        return;
    }

    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'redis> ' });
    console.log('Konsola Redis. Wpisz polecenie (np. KEYS *), "exit" kończy pracę.');
    rl.prompt();
    rl.on('line', async (linia) => {
        linia = linia.trim();
        if (linia === 'exit' || linia === 'quit') return rl.close();
        rl.pause();
        await wykonaj(linia);
        rl.resume();
        rl.prompt();
    });
    rl.on('close', () => redis.disconnect());
})();
