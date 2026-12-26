// Verschlüsselt Radar-Daten für die App: RSA-OAEP (SHA-256) + AES-256-GCM.
// Aufruf: node scripts/radar-pack.js <klartext-ordner>
// Liest radar/key.pub (öffentlicher Schlüssel der App) und schreibt radar/<name>.json.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = process.argv[2], R = path.join(__dirname, '..', 'radar');
const pubB64 = fs.readFileSync(path.join(R, 'key.pub'), 'utf8').trim();
const spki = Buffer.from(pubB64, 'base64');
const key = crypto.createPublicKey({key: spki, format: 'der', type: 'spki'});
const fp = crypto.createHash('sha256').update(spki).digest('base64').replace(/[^a-z0-9]/gi, '').slice(0, 10);
for (const k of ['zvg', 'aus', 'lea']) {
  const f = path.join(dir, k + '.json'); if (!fs.existsSync(f)) continue;
  const pt = Buffer.from(JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8'))));
  const aes = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', aes, iv); const ct = Buffer.concat([c.update(pt), c.final(), c.getAuthTag()]);
  const ek = crypto.publicEncrypt({key, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256'}, aes);
  fs.writeFileSync(path.join(R, k + '.json'), JSON.stringify({v: 1, fp, t: new Date().toISOString(), ek: ek.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64')}));
  console.log(k, '→ radar/' + k + '.json', ct.length, 'Bytes, Schlüssel', fp);
}
