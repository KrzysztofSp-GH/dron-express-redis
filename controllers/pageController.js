const fs = require('fs');
const path = require('path');
const redis = require('../db/redis');
const { wyniki, pobierzHashe, dzienRoku } = require('../db/pomoc');

const MATERIALY = ['PETG', 'ABS', 'PLA', 'TPU'];

const PARAMETRY = {
    WPNAV_SPEED: 'Prędkość lotu między waypointami [cm/s]',
    RTL_ALT: 'Wysokość powrotu do punktu startu (RTL) [cm]',
    FENCE_RADIUS: 'Promień wirtualnego ogrodzenia (geofence) [m]',
    FENCE_ALT_MAX: 'Maksymalna wysokość geofence [m]',
    ANGLE_MAX: 'Maksymalny kąt przechylenia [centystopnie]',
    BATT_LOW_VOLT: 'Napięcie ostrzegawcze baterii [V]',
    BATT_CRT_VOLT: 'Napięcie krytyczne baterii [V]'
};

const nieZnaleziono = (res, wiadomosc) =>
    res.status(404).render('error', { tytul: 'Nie znaleziono', wiadomosc });

const wyswietlStroneGlowna = async (req, res) => {
    const [odwiedziny, firmware, liczbaLotow, dniLotow, liczbaWydrukow, zadania] = wyniki(
        await redis.multi()
            .incr('licznik:odwiedziny')
            .mget('firmware:ardupilot', 'firmware:jetpack', 'firmware:ultralytics', 'firmware:mavros')
            .scard('loty:wszystkie')
            .bitcount('loty:2026:dni')
            .scard('wydruki:wszystkie')
            .lrange('zadania:do_zrobienia', 0, 2)
            .exec()
    );

    res.render('home', {
        tytul: 'Praca Magisterska - Dron AI',
        statystyki: { odwiedziny, liczbaLotow, dniLotow, liczbaWydrukow },
        firmware: { ardupilot: firmware[0], jetpack: firmware[1], ultralytics: firmware[2], mavros: firmware[3] },
        zadania
    });
};

const wyswietlListeSprzetu = async (req, res) => {
    const ids = await redis.smembers('sprzet:wszystkie');

    const pipeline = redis.pipeline();
    ids.forEach(id => pipeline.hmget(`sprzet:${id}`, 'nazwa', 'kategoria', 'waga_g'));
    const dane = wyniki(await pipeline.exec());

    const sprzet = dane
        .map(([nazwa, kategoria, waga], i) => ({ id: ids[i], nazwa, kategoria, waga_g: parseFloat(waga) || 0 }))
        .sort((a, b) => a.kategoria.localeCompare(b.kategoria) || a.nazwa.localeCompare(b.nazwa));
    const masa = sprzet.filter(s => s.kategoria !== 'naziemne').reduce((suma, s) => suma + s.waga_g, 0);

    res.render('hardware_lista', {
        tytul: 'Sprzęt drona',
        sprzet,
        masa
    });
};

const wyswietlSzczegolySprzetu = async (req, res) => {
    const id = req.params.id;
    const sprzet = await redis.hgetall(`sprzet:${id}`);

    if (!sprzet.nazwa) return nieZnaleziono(res, 'Nie znaleziono takiego komponentu sprzętowego.');

    res.render('hardware', {
        tytul: sprzet.nazwa,
        sprzet
    });
};

const wyswietlArdupilot = async (req, res) => {
    const nazwy = Object.keys(PARAMETRY);
    const [dane, wersja, wartosci] = wyniki(
        await redis.pipeline()
            .hgetall('oprogramowanie:ardupilot')
            .get('firmware:ardupilot')
            .mget(nazwy.map(n => `param:${n}`))
            .exec()
    );

    res.render('ardupilot', {
        tytul: 'Oprogramowanie ArduPilot',
        dane,
        wersja,
        parametry: nazwy.map((n, i) => ({ nazwa: n, opis: PARAMETRY[n], wartosc: wartosci[i] })),
        komunikat: req.query.zapisano
            ? `Zmieniono ${req.query.zapisano}: ${req.query.stara} → ${req.query.nowa}`
            : null,
        blad: req.query.blad
    });
};

const zmienParametr = async (req, res) => {
    const nazwa = req.body.nazwa;
    const wartosc = parseFloat(req.body.wartosc);

    if (!PARAMETRY[nazwa] || !isFinite(wartosc)) {
        return res.redirect('/ardupilot?blad=' + encodeURIComponent('Niepoprawny parametr lub wartość.'));
    }

    const stara = await redis.set(`param:${nazwa}`, String(wartosc), 'GET');
    res.redirect(`/ardupilot?zapisano=${nazwa}&stara=${encodeURIComponent(stara)}&nowa=${wartosc}`);
};

const filtrujIWyswietlWydruki = async (req, res) => {
    const szukanaFraza = (req.query.nazwa || '').toLowerCase().trim();
    const wybranyMaterial = MATERIALY.includes(req.query.material) ? req.query.material : 'Wszystkie';
    const tylkoGotowe = req.query.gotowe === 'on';

    const zbiory = [wybranyMaterial === 'Wszystkie' ? 'wydruki:wszystkie' : `material:${wybranyMaterial}`];
    if (tylkoGotowe) zbiory.push('wydruki:gotowe');

    const ids = (await redis.sinter(...zbiory)).sort((a, b) => a - b);
    const wydruki = (await pobierzHashe(ids.map(id => `wydruk:${id}`)))
        .map((w, i) => Object.assign({ id: ids[i] }, w))
        .filter(w => w.nazwa && w.nazwa.toLowerCase().includes(szukanaFraza));

    res.render('prints', {
        tytul: 'Wydruki 3D',
        wydruki,
        materialy: MATERIALY,
        filtry: { nazwa: req.query.nazwa || '', material: wybranyMaterial, gotowe: tylkoGotowe },
        dzisiaj: new Date().toISOString().slice(0, 10),
        blad: req.query.blad
    });
};

const dodajWydruk = async (req, res) => {
    const nazwa = (req.body.nazwa || '').trim();
    const material = req.body.material;
    const waga = parseFloat(req.body.waga_g);
    const czas = parseInt(req.body.czas_druku_min, 10);
    const data = /^\d{4}-\d{2}-\d{2}$/.test(req.body.data_druku) ? req.body.data_druku : new Date().toISOString().slice(0, 10);
    const opis = (req.body.opis || '').trim();

    if (!nazwa || !MATERIALY.includes(material) || !(waga > 0) || !(czas > 0)) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.redirect('/prints?blad=' + encodeURIComponent('Uzupełnij poprawnie wszystkie pola formularza.'));
    }

    const id = await redis.incr('licznik:wydruki');
    const gotowe = req.file ? 1 : 0;
    if (req.file) {
        fs.renameSync(req.file.path, path.join(path.dirname(req.file.path), `${id}.3mf`));
    }

    const transakcja = redis.multi()
        .hset(`wydruk:${id}`, { nazwa, material, gotowe, waga_g: waga, czas_druku_min: czas, data_druku: data, opis })
        .sadd('wydruki:wszystkie', id)
        .sadd(`material:${material}`, id)
        .zadd('ranking:wydruki:czas', czas, id);
    if (gotowe) transakcja.sadd('wydruki:gotowe', id);
    if (data.startsWith('2026-')) transakcja.setbit('druk:2026:dni', dzienRoku(data), 1);
    wyniki(await transakcja.exec());

    res.redirect(`/prints/wydruk/${id}`);
};

const wyswietlSzczegolyWydruku = async (req, res) => {
    const id = req.params.id;
    const [wydruk, pozycja, liczba] = wyniki(
        await redis.pipeline()
            .hgetall(`wydruk:${id}`)
            .zrevrank('ranking:wydruki:czas', id)
            .zcard('ranking:wydruki:czas')
            .exec()
    );

    if (!wydruk.nazwa) return nieZnaleziono(res, 'Nie znaleziono wydruku o podanym ID.');

    res.render('wydruk_detale', {
        tytul: `Szczegóły wydruku: ${wydruk.nazwa}`,
        wydruk: Object.assign({ id }, wydruk),
        pozycja: pozycja === null ? null : pozycja + 1,
        liczba
    });
};

module.exports = {
    wyswietlStroneGlowna,
    wyswietlListeSprzetu,
    wyswietlSzczegolySprzetu,
    wyswietlArdupilot,
    zmienParametr,
    filtrujIWyswietlWydruki,
    dodajWydruk,
    wyswietlSzczegolyWydruku
};
