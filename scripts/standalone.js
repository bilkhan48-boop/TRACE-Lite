'use strict';

// Pack the same local files into a portable HTML for an offline presentation.
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(base, name), 'utf8');
const uri = (mime, bytes) => 'data:' + mime + ';base64,' + Buffer.from(bytes).toString('base64');
const mark = uri('image/svg+xml', read('assets/trace.svg'));
const page = read('index.html')
  .replace(
    /<link href="([^"]+\.css)" rel="stylesheet">/g,
    (_, file) =>
      '<style>' +
      read(file).replace(
        /url\(\.\.\/(assets\/[^)]+)\)/g,
        (_, font) => 'url(' + uri('font/woff2', fs.readFileSync(path.join(base, font))) + ')',
      ) +
      '</style>',
  )
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) =>
      '<script src="' +
      uri('text/javascript', read(file).replaceAll('assets/trace.svg', mark)) +
      '"></script>',
  )
  .replaceAll('assets/trace.svg', mark);
const credits = ['Inter', 'Lucide', 'Phone'].map((name) => read('assets/' + name + '-LICENSE.txt')).join('\n');
const file = path.resolve(process.argv[2] || 'TRACE-Lite.html');
fs.writeFileSync(file, page + '\n<!--\n' + credits.replaceAll('--', '—') + '\n-->\n', 'utf8');
console.log(file);
