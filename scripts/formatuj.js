function formatuj(wynik, wciecie = '') {
    if (wynik === null) return '(nil)';
    if (typeof wynik === 'number') return `(integer) ${wynik}`;
    if (Array.isArray(wynik)) {
        if (wynik.length === 0) return '(empty array)';
        return wynik
            .map((el, i) => {
                const pref = `${i + 1}) `;
                const tekst = formatuj(el, wciecie + ' '.repeat(pref.length));
                return (i === 0 ? '' : wciecie) + pref + tekst;
            })
            .join('\n');
    }
    if (Buffer.isBuffer(wynik)) wynik = wynik.toString();
    return wynik === 'OK' ? 'OK' : `"${String(wynik).replace(/\n/g, '\\n')}"`;
}

module.exports = formatuj;
