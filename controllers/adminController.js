const fs = require('fs');
const redis = require('../db/redis');
const { wyniki, pobierzHashe } = require('../db/pomoc');

const wyswietlPanelAdmina = async (req, res) => {
    const ids = await redis.lrange('aktualnosci', 0, -1);
    const aktualnosci = (await pobierzHashe(ids.map(id => `aktualnosc:${id}`)))
        .map((a, i) => Object.assign({ id: ids[i] }, a));

    res.render('admin', {
        tytul: 'Aktualności i Panel',
        aktualnosci
    });
};

const komunikat = (kolor, tresc) => `
    <div style="font-family: sans-serif; text-align: center; margin-top: 50px;">
        <h2 style="color: ${kolor};">${tresc}</h2>
        <br>
        <a href="/admin">Wróć do aktualności</a> | <a href="/">Wróć na stronę główną</a>
    </div>`;

const zabezpiecz = tekst => String(tekst)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const odbierzFormularzPost = async (req, res) => {
    const wpisaneHaslo = req.body.haslo;
    const tytul = (req.body.tytul_zdjecia || '').trim();

    if (wpisaneHaslo !== 'Student123' || !tytul) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.send(komunikat('red', 'Błąd autoryzacji! Niepoprawne hasło lub brak tytułu.'));
    }

    const zdjecie = req.file ? '/images/' + req.file.filename : '';
    const id = await redis.incr('licznik:aktualnosci');

    wyniki(
        await redis.multi()
            .hset(`aktualnosc:${id}`, { tytul, zdjecie, data: new Date().toISOString().slice(0, 10) })
            .lpush('aktualnosci', id)
            .exec()
    );

    res.send(komunikat('green', `Dodano nowy wpis nr ${id}: ${zabezpiecz(tytul)}`));
};

const usunWpis = async (req, res) => {
    const wpisaneHaslo = req.body.haslo;
    const id = parseInt(req.body.numer_wpisu, 10);

    if (wpisaneHaslo !== 'Student123') {
        return res.send(komunikat('red', 'Błąd autoryzacji! Niepoprawne hasło.'));
    }
    if (!(id > 0) || !(await redis.exists(`aktualnosc:${id}`))) {
        return res.send(komunikat('red', 'Nie ma wpisu o podanym numerze.'));
    }

    const tytul = await redis.hget(`aktualnosc:${id}`, 'tytul');
    wyniki(
        await redis.multi()
            .del(`aktualnosc:${id}`)
            .lrem('aktualnosci', 0, id)
            .exec()
    );

    res.send(komunikat('green', `Usunięto wpis nr ${id}: ${zabezpiecz(tytul)}`));
};

module.exports = {
    wyswietlPanelAdmina,
    odbierzFormularzPost,
    usunWpis
};
