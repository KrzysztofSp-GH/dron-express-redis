const fs = require('fs');
const path = require('path');
const redis = require('../db/redis');
const { wczytajPolecenia } = require('./parser');
const formatuj = require('./formatuj');

(async () => {
    const [plik, plikWynikowy] = process.argv.slice(2);
    if (!plik) {
        console.log('Użycie: node scripts/wykonaj.js <plik.redis> [wynik.txt]');
        process.exit(1);
    }

    const linieZrodla = fs.readFileSync(path.resolve(plik), 'utf8')
        .split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const polecenia = wczytajPolecenia(linieZrodla.join('\n'));
    const wyjscie = [];

    for (let i = 0; i < polecenia.length; i++) {
        const [nazwa, ...args] = polecenia[i];
        if (nazwa.toUpperCase() === 'ECHO') {
            wyjscie.push('', `### ${args.join(' ')}`);
            continue;
        }
        let wynik;
        try {
            wynik = formatuj(await redis.call(nazwa, ...args));
        } catch (err) {
            wynik = `(error) ${err.message}`;
        }
        wyjscie.push(`> ${linieZrodla[i]}`, wynik);
    }

    const tekst = wyjscie.join('\n').trim() + '\n';
    console.log(tekst);
    if (plikWynikowy) {
        fs.writeFileSync(plikWynikowy, tekst);
        console.log(`Zapisano wyniki do ${plikWynikowy}`);
    }
    redis.disconnect();
})();
