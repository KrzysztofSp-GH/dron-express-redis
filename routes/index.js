const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { opakuj } = require('../db/pomoc');

const kontrolerStron = require('../controllers/pageController');
const kontrolerLotow = require('../controllers/lotyController');

const upload3mf = multer({
    dest: 'public/downloads/',
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => cb(null, path.extname(file.originalname).toLowerCase() === '.3mf')
});

router.get('/', opakuj(kontrolerStron.wyswietlStroneGlowna));

router.get('/hardware', opakuj(kontrolerStron.wyswietlListeSprzetu));
router.get('/hardware/:id', opakuj(kontrolerStron.wyswietlSzczegolySprzetu));

router.get('/ardupilot', opakuj(kontrolerStron.wyswietlArdupilot));
router.post('/ardupilot/parametr', opakuj(kontrolerStron.zmienParametr));

router.get('/prints', opakuj(kontrolerStron.filtrujIWyswietlWydruki));
router.post('/prints/dodaj', upload3mf.single('plik_3mf'), opakuj(kontrolerStron.dodajWydruk));
router.get('/prints/wydruk/:id', opakuj(kontrolerStron.wyswietlSzczegolyWydruku));

router.get('/loty', opakuj(kontrolerLotow.wyswietlLoty));
router.get('/yolo', opakuj(kontrolerLotow.wyswietlYolo));
router.get('/raport', opakuj(kontrolerLotow.wyswietlRaport));

module.exports = router;
