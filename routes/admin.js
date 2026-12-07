const express = require('express');
const router = express.Router();
const multer = require('multer');
const { opakuj } = require('../db/pomoc');

const kontrolerAdmina = require('../controllers/adminController');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/images/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '_' + file.originalname);
    }
});

const upload = multer({ storage: storage });

router.get('/', opakuj(kontrolerAdmina.wyswietlPanelAdmina));

router.post('/dodaj-wpis', upload.single('plik_zdjecia'), opakuj(kontrolerAdmina.odbierzFormularzPost));

router.post('/usun-wpis', opakuj(kontrolerAdmina.usunWpis));

module.exports = router;