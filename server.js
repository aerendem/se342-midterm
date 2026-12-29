// Uygulamayı başlatır: npm start   |   Demo verisine dönmek için: npm run reset
import { rmSync } from 'node:fs';
import { veritabaniAc } from './db.js';
import { uygulamaOlustur } from './app.js';

const KLASOR = './veri';
const PORT = process.env.PORT || 3000;

if (process.argv.includes('--reset')) rmSync(KLASOR, { recursive: true, force: true });

const db = await veritabaniAc(KLASOR);
uygulamaOlustur(db).listen(PORT, () => {
  console.log(`Uygulama çalışıyor: http://localhost:${PORT}`);
});
