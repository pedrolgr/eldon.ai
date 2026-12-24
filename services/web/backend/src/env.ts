import { config } from 'dotenv';
import { resolve } from 'node:path';

// Um único .env, na raiz do repositório, vale para os três serviços.
config({ path: resolve(__dirname, '../../../../.env'), quiet: true });

process.env.API_URL ||= 'http://localhost:3000';
process.env.FRONTEND_URL ||= 'http://localhost:5173';

const REQUIRED = [
  'DATABASE_URL',
  'GROQ_API_KEY',
  'CLIENT_ID',
  'CLIENT_SECRET',
  'JWT_SECRET',
  'BOT_API_KEY',
];

const missing = REQUIRED.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Preencha no .env da raiz: ${missing.join(', ')}`);
  process.exit(1);
}
