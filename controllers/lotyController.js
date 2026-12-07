const fs = require('fs');
const path = require('path');
const redis = require('../db/redis');
const { pobierzHashe, paryZWynikami } = require('../db/pomoc');

const SORTOWANIA = { czas: 'ranking:loty:czas', wykrycia: 'ranking:loty:wykrycia' };

const wyswietlLoty = async (req, res) => {
    const sort = SORTOWANIA[req.query.sort] ? req.query.sort : 'data';

    let ids;
    if (sort === 'data') {
        ids = (await redis.smembers('loty:wszystkie')).sort((a, b) => a - b);
    } else {
        ids = paryZWynikami(await redis.zrevrange(SORTOWANIA[sort], 0, -1, 'WITHSCORES')).map(p => p.id);
    }

    const loty = (await pobierzHashe(ids.map(id => `lot:${id}`))).map((l, i) => Object.assign({ id: ids[i] }, l));
    const dniLotow = await redis.bitcount('loty:2026:dni');

    res.render('loty', {
        tytul: 'Loty testowe',
        loty,
        sort,
        dniLotow
    });
};

const wyswietlYolo = async (req, res) => {
    const ranking = paryZWynikami(await redis.zrevrange('ranking:yolo:map', 0, -1, 'WITHSCORES'));
    const [dane, klasy, najszybszy] = await Promise.all([
        pobierzHashe(ranking.map(r => `yolo:${r.id}`)),
        redis.smembers('yolo:klasy_sledzone'),
        redis.zrevrange('ranking:yolo:fps', 0, 0, 'WITHSCORES')
    ]);
    const nazwaNajszybszego = await redis.hget(`yolo:${najszybszy[0]}`, 'nazwa');

    res.render('yolo', {
        tytul: 'Modele YOLO',
        modele: ranking.map((r, i) => Object.assign({ id: r.id, miejsce: i + 1 }, dane[i])),
        klasy: klasy.sort(),
        najszybszy: { nazwa: nazwaNajszybszego, fps: najszybszy[1] }
    });
};

redis.defineCommand('statystykiModeli', {
    numberOfKeys: 1,
    lua: fs.readFileSync(path.join(__dirname, '..', 'baza', 'lua', 'statystyki_modeli.lua'), 'utf8')
});

const WYNIKI_LOTU = ['wszystkie', 'udany', 'przerwany', 'awaria'];

const wyswietlRaport = async (req, res) => {
    const min = parseInt(req.query.min, 10) >= 0 ? parseInt(req.query.min, 10) : 0;
    const wynik = WYNIKI_LOTU.includes(req.query.wynik) ? req.query.wynik : 'wszystkie';

    const [naglowek, ...wiersze] = await redis.statystykiModeli('loty:wszystkie', min, wynik);

    res.render('raport', {
        tytul: 'Raport modeli YOLO',
        naglowek,
        wiersze,
        min,
        wynik,
        wynikiLotu: WYNIKI_LOTU
    });
};

module.exports = { wyswietlLoty, wyswietlYolo, wyswietlRaport };
