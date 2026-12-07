// Tworzy plik baza/misja.redis z poleceniami JSON.SET na podstawie plików .json.
// Dokument jest minifikowany (bez zbędnych spacji i nowych linii).
// Użycie: node scripts/json-do-redis.js
const fs = require('fs');
const path = require('path');

const katalog = path.join(__dirname, '..', 'baza');
const dokumenty = [
    { plik: 'misja.json', klucz: 'misja:1' },
    { plik: 'misja2.json', klucz: 'misja:2' }
];

const linie = dokumenty.map(({ plik, klucz }) => {
    const json = JSON.stringify(JSON.parse(fs.readFileSync(path.join(katalog, plik), 'utf8')));
    if (json.includes("'")) throw new Error(`${plik}: dokument nie może zawierać apostrofów (')`);
    console.log(`${plik} -> ${klucz}: ${json.length} znaków po minifikacji`);
    return `JSON.SET ${klucz} $ '${json}'`;
});

fs.writeFileSync(path.join(katalog, 'misja.redis'), linie.join('\n') + '\n');
console.log('Zapisano baza/misja.redis');
