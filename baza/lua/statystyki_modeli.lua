-- Statystyki lotów testowych w podziale na modele YOLO.
--
-- Odpowiednik zapytania SQL:
--   SELECT y.nazwa, COUNT(*), SUM(l.czas_s), SUM(l.wykrycia),
--          SUM(l.wykrycia) / (SUM(l.czas_s) / 60) AS wykrycia_na_minute,
--          AVG(l.sr_fps), AVG(l.sr_fps) / y.fps_benchmark * 100, najdłuższy lot
--   FROM loty l JOIN yolo y ON y.id = l.model
--   WHERE l.wykrycia >= :min_wykryc AND (:wynik = 'wszystkie' OR l.wynik = :wynik)
--   GROUP BY l.model
--   ORDER BY wykrycia_na_minute DESC
--
-- Użycie:
--   EVAL "<treść skryptu>" 1 loty:wszystkie <min_wykryc> <wynik>
--   KEYS[1] - zbiór z numerami lotów (loty:wszystkie)
--   ARGV[1] - minimalna liczba wykryć w locie (np. 0 lub 100)
--   ARGV[2] - wynik lotu: wszystkie | udany | przerwany | awaria
-- Przykład:
--   redis-cli EVAL "$(cat baza/lua/statystyki_modeli.lua)" 1 loty:wszystkie 100 udany

local minWykryc = tonumber(ARGV[1]) or 0
local filtrWyniku = ARGV[2] or 'wszystkie'

local grupy = {}      -- model -> zsumowane dane
local modele = {}     -- lista modeli w kolejności napotkania

-- 1. Przejście po wszystkich lotach i grupowanie według modelu
local ids = redis.call('SMEMBERS', KEYS[1])
for _, id in ipairs(ids) do
    local lot = redis.call('HMGET', 'lot:' .. id, 'model', 'czas_s', 'wykrycia', 'sr_fps', 'wynik')
    local model = lot[1]
    local czas = tonumber(lot[2]) or 0
    local wykrycia = tonumber(lot[3]) or 0
    local fps = tonumber(lot[4]) or 0
    local wynik = lot[5]

    if model and wykrycia >= minWykryc and (filtrWyniku == 'wszystkie' or wynik == filtrWyniku) then
        local g = grupy[model]
        if not g then
            g = { loty = 0, czas = 0, wykrycia = 0, sumaFps = 0, najdluzszy = id, najdluzszyCzas = -1 }
            grupy[model] = g
            table.insert(modele, model)
        end
        g.loty = g.loty + 1
        g.czas = g.czas + czas
        g.wykrycia = g.wykrycia + wykrycia
        g.sumaFps = g.sumaFps + fps
        if czas > g.najdluzszyCzas then
            g.najdluzszy = id
            g.najdluzszyCzas = czas
        end
    end
end

-- 2. Obliczenie średnich i złączenie z danymi modelu (yolo:<model>)
local wiersze = {}
for _, model in ipairs(modele) do
    local g = grupy[model]
    local dane = redis.call('HMGET', 'yolo:' .. model, 'nazwa', 'fps_benchmark')
    local nazwa = dane[1] or model
    local benchmark = tonumber(dane[2])
    local srFps = g.sumaFps / g.loty
    local naMinute = 0
    if g.czas > 0 then
        naMinute = g.wykrycia / (g.czas / 60)
    end
    local procent = '-'
    if benchmark and benchmark > 0 then
        procent = string.format('%.0f%%', srFps / benchmark * 100)
    end

    table.insert(wiersze, {
        sort = naMinute,
        dane = {
            nazwa,
            tostring(g.loty),
            tostring(g.czas),
            tostring(g.wykrycia),
            string.format('%.1f', naMinute),
            string.format('%.1f', srFps),
            procent,
            'lot ' .. g.najdluzszy .. ' (' .. g.najdluzszyCzas .. ' s)'
        }
    })
end

-- 3. Sortowanie malejąco według liczby wykryć na minutę
table.sort(wiersze, function(a, b) return a.sort > b.sort end)

-- 4. Wynik: wiersz nagłówka + wiersze danych (liczby jako tekst, bo Redis
--    obcina liczby zmiennoprzecinkowe zwracane z Lua do całkowitych)
local wynik = { { 'model', 'loty', 'czas_s', 'wykrycia', 'wykrycia_na_min', 'sr_fps', 'proc_benchmarku', 'najdluzszy_lot' } }
for _, w in ipairs(wiersze) do
    table.insert(wynik, w.dane)
end
return wynik
