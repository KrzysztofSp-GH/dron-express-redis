// Przykład: npm run lua -- baza/lua/statystyki_modeli.lua 1 loty:wszystkie 100 udany
const fs = require('fs');
const path = require('path');
const redis = require('../db/redis');
const formatuj = require('./formatuj');

(async () => {
    const [plik, ...reszta] = process.argv.slice(2);
    if (!plik || reszta.length === 0) {
        console.log('Użycie: node scripts/lua.js <plik.lua> <liczba_kluczy> [klucze...] [argumenty...]');
        process.exit(1);
    }

    const skrypt = fs.readFileSync(path.resolve(plik), 'utf8');
    console.log(`> EVAL "<${path.basename(plik)}>" ${reszta.join(' ')}`);
    try {
        console.log(formatuj(await redis.eval(skrypt, ...reszta)));
    } catch (err) {
        console.log(`(error) ${err.message}`);
    }
    redis.disconnect();
})();
