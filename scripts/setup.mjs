// Cria ou completa o .env da raiz, sem alterar o que já foi preenchido, e instala os serviços.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const envFile = new URL('.env', root);
const example = readFileSync(new URL('.env.example', root), 'utf8');
let env = existsSync(envFile) ? readFileSync(envFile, 'utf8') : example;

const valueOf = (name) => env.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1].trim();

for (const [, name, initial] of example.matchAll(/^(\w+)=(.*)$/gm)) {
  if (valueOf(name)) continue;

  const isSecret = name === 'JWT_SECRET' || name === 'BOT_API_KEY';
  const line = `${name}=${isSecret ? randomBytes(32).toString('hex') : initial}`;

  env = valueOf(name) === undefined
    ? `${env.trimEnd()}\n${line}\n`
    : env.replace(new RegExp(`^${name}=.*$`, 'm'), line);
}
writeFileSync(envFile, env, { mode: 0o600 });

for (const service of ['bot', 'web/backend', 'web/frontend']) {
  execSync('npm install', { cwd: new URL(`services/${service}/`, root), stdio: 'inherit' });
}

const empty = [...env.matchAll(/^(\w+)=\s*$/gm)].map(([, name]) => name);
console.log(empty.length > 0 ? `\nFalta preencher no .env: ${empty.join(', ')}` : '\nTudo pronto. Rode: npm run dev');
