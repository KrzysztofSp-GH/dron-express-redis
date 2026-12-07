const fs = require('fs');
const path = require('path');
const redis = require('../db/redis');
const { wczytajPolecenia } = require('./parser');

(async () => {
    const argumenty = process.argv.slice(2);
    const reset = argumenty.includes('--reset');
    const pliki = argumenty.filter(a => a !== '--reset');

    if (pliki.length === 0) {
        console.log('Podaj plik(i) z poleceniami, np.: node scripts/seed.js baza/dane.redis');
        process.exit(1);
    }

    try {
        if (reset) {
            await redis.flushdb();
            console.log('Wyczyszczono bazę (FLUSHDB).');
        }

        for (const plik of pliki) {
            const polecenia = wczytajPolecenia(fs.readFileSync(path.resolve(plik), 'utf8'));
            const pipeline = redis.pipeline();
            polecenia.forEach(([nazwa, ...args]) => pipeline.call(nazwa, ...args));
            const wyniki = await pipeline.exec();

            const bledy = wyniki
                .map(([err], i) => err && `  linia polecenia ${i + 1} (${polecenia[i][0]} ${polecenia[i][1] || ''}): ${err.message}`)
                .filter(Boolean);

            console.log(`${plik}: wykonano ${polecenia.length} poleceń, błędów: ${bledy.length}`);
            bledy.forEach(b => console.log(b));
        }

        console.log('Liczba kluczy w bazie:', await redis.dbsize());
    } catch (err) {
        console.error('Błąd:', err.message);
        process.exitCode = 1;
    } finally {
        redis.disconnect();
    }
})();
