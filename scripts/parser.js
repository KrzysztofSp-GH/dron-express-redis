function podzielLinie(linia) {
    const args = [];
    let i = 0;
    const n = linia.length;

    while (i < n) {
        while (i < n && /\s/.test(linia[i])) i++;
        if (i >= n) break;

        let arg = '';
        if (linia[i] === '"') {
            i++;
            while (i < n && linia[i] !== '"') {
                if (linia[i] === '\\' && i + 1 < n) {
                    const z = linia[++i];
                    if (z === 'n') arg += '\n';
                    else if (z === 't') arg += '\t';
                    else if (z === 'r') arg += '\r';
                    else if (z === 'x' && /^[0-9a-fA-F]{2}$/.test(linia.substr(i + 1, 2))) {
                        arg += String.fromCharCode(parseInt(linia.substr(i + 1, 2), 16));
                        i += 2;
                    } else arg += z;
                } else {
                    arg += linia[i];
                }
                i++;
            }
            if (i >= n) throw new Error('Niezamknięty cudzysłów: ' + linia);
            i++;
        } else if (linia[i] === "'") {
            i++;
            while (i < n && linia[i] !== "'") {
                if (linia[i] === '\\' && linia[i + 1] === "'") i++;
                arg += linia[i];
                i++;
            }
            if (i >= n) throw new Error('Niezamknięty apostrof: ' + linia);
            i++;
        } else {
            while (i < n && !/\s/.test(linia[i])) arg += linia[i++];
        }
        args.push(arg);
    }
    return args;
}

// Zamienia zawartość pliku na listę poleceń (pomija puste linie i komentarze #).
function wczytajPolecenia(tekst) {
    return tekst
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('#'))
        .map(podzielLinie);
}

module.exports = { podzielLinie, wczytajPolecenia };
