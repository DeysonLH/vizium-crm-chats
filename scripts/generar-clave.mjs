// Uso: npm run clave   (pide la contraseña y muestra el hash para ADMIN_PASSWORD_HASH)
import { createInterface } from 'node:readline/promises';
import { hashear } from '../netlify/lib/seguridad.mjs';
const r = createInterface({ input: process.stdin, output: process.stdout });
const c = await r.question('Contraseña nueva: ');
r.close();
console.log(await hashear(c));
