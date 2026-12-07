const redis = require('./redis');

function wyniki(lista) {
    return lista.map(([err, wynik]) => {
        if (err) throw err;
        return wynik;
    });
}

async function pobierzHashe(klucze) {
    if (klucze.length === 0) return [];
    const pipeline = redis.pipeline();
    klucze.forEach(klucz => pipeline.hgetall(klucz));
    return wyniki(await pipeline.exec());
}

function paryZWynikami(lista) {
    const pary = [];
    for (let i = 0; i < lista.length; i += 2) {
        pary.push({ id: lista[i], wynik: parseFloat(lista[i + 1]) });
    }
    return pary;
}

function dzienRoku(data) {
    const d = new Date(data + 'T00:00:00Z');
    return Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
}

const opakuj = fn => (req, res, next) => fn(req, res, next).catch(next);

module.exports = { wyniki, pobierzHashe, paryZWynikami, dzienRoku, opakuj };
