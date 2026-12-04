// Pagalbinės priemonės integraciniams testams: laikina DB, serveris laisvame prievade
// ir HTTP klientas su slapukais bei CSRF žetonu (kaip naršyklė).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Laikinas aplankas DB ir įkėlimams – tikra database/app.sqlite nepaliečiama
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'osu-tracker-test-'));
process.env.DB_PATH = path.join(tmpDir, 'test.sqlite');
process.env.UPLOADS_DIR = path.join(tmpDir, 'uploads');
fs.mkdirSync(process.env.UPLOADS_DIR);

const { createDatabase } = require('../../database/reset');
createDatabase(process.env.DB_PATH);

const app = require('../../src/app');

// Apsauga: jei kelias kažkodėl nerodo į laikiną aplanką, testai nevykdomi
if (!require('../../src/paths').dbPath.startsWith(tmpDir)) {
  throw new Error('Testai turi naudoti laikiną DB, o ne database/app.sqlite');
}

async function startServer() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    uploadsDir: process.env.UPLOADS_DIR,
    uploadedFiles: () => fs.readdirSync(process.env.UPLOADS_DIR),
    db: () => require('../../src/db').get(),
    async stop() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
      // Windows neleidžia trinti atidaryto failo: pirmiau uždaroma DB
      require('../../src/db').close();
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch (err) {
        // Laikino aplanko nepavyko ištrinti – testų rezultatui tai neturi įtakos
        console.warn('Nepavyko ištrinti laikino aplanko:', tmpDir, err.code);
      }
    },
  };
}

class Client {
  constructor(base) {
    this.base = base;
    this.cookies = new Map();
    this.token = null;
  }

  cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async request(method, url, { body, headers = {} } = {}) {
    const res = await fetch(this.base + url, {
      method,
      body,
      redirect: 'manual',
      headers: { ...headers, ...(this.cookies.size ? { Cookie: this.cookieHeader() } : {}) },
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(';');
      const [name, value] = pair.split('=');
      const expired = attrs.some((a) => /expires=Thu, 01 Jan 1970/i.test(a));
      if (expired || value === '') this.cookies.delete(name.trim());
      else this.cookies.set(name.trim(), value);
    }
    const text = await res.text();
    const token = /name="_csrf" value="([^"]+)"/.exec(text);
    if (token) this.token = token[1];
    const location = res.headers.get('location');
    return {
      status: res.status,
      text,
      headers: res.headers,
      location: location ? location.replace(this.base, '') : null,
    };
  }

  get(url) {
    return this.request('GET', url);
  }

  // Įprasta forma (application/x-www-form-urlencoded). csrf: false – siųsti be žetono.
  post(url, data = {}, { csrf = true } = {}) {
    const body = new URLSearchParams();
    if (csrf && this.token) body.append('_csrf', this.token);
    for (const [k, v] of Object.entries(data)) {
      for (const item of [].concat(v)) body.append(k, item);
    }
    return this.request('POST', url, { body });
  }

  // Forma su failu (multipart/form-data). file: { buffer, filename, type }
  postMultipart(url, data = {}, file = null, { csrf = true } = {}) {
    const form = new FormData();
    if (csrf && this.token) form.append('_csrf', this.token);
    for (const [k, v] of Object.entries(data)) form.append(k, String(v));
    if (file) form.append('screenshot', new Blob([file.buffer], { type: file.type }), file.filename);
    return this.request('POST', url, { body: form });
  }

  async login(login, password) {
    await this.get('/prisijungti');
    const res = await this.post('/prisijungti', { login, password });
    await this.get('/'); // naujas CSRF žetonas po sesijos atnaujinimo
    return res;
  }
}

// Tikras mažas PNG paveikslėlis (16×16)
function makePng() {
  const zlib = require('node:zlib');
  const crc = (buf) => {
    let c, crcVal = 0xffffffff;
    for (const b of buf) {
      c = (crcVal ^ b) & 0xff;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcVal = (crcVal >>> 8) ^ c;
    }
    return (crcVal ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const w = 16, h = 16;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.concat(Array.from({ length: h }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0xaa)])));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

module.exports = { startServer, Client, makePng };
