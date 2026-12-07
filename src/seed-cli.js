import 'dotenv/config';
import { config } from './config.js';
import { bootstrap, seedDemo } from './seed.js';

const { admin } = await bootstrap();
console.log(`[seed] Admin siap: ${admin.email}`);

if (!config.seedDemo) {
  console.log('[seed] SEED_DEMO=false. Data demo tidak dimuat.');
  console.log('[seed] Set SEED_DEMO=true di .env jika ingin memuat data contoh.');
} else {
  const inserted = await seedDemo();
  if (!inserted) console.log('[seed] Data demo sudah pernah dimuat atau database sudah berisi data.');
}

console.log('[seed] Selesai.');
