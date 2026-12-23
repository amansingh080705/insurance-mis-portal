import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const version = pkg.version || '1.0.0';
const outDir = path.resolve('dist-zips');
fs.mkdirSync(outDir, { recursive: true });

const zipPath = path.join(outDir, `Insurance-MIS-Portal-v${version}.zip`);
const output = fs.createWriteStream(zipPath);
const archive = archiver('zip', { zlib: { level: 9 } });

output.on('close', () => {
  console.log(`Created ${zipPath} (${archive.pointer()} bytes)`);
});

archive.on('error', (err) => {
  throw err;
});

archive.pipe(output);

archive.glob('**/*', {
  dot: true,
  ignore: [
    'node_modules/**',
    'dist/**',
    'dist-zips/**',
    'data/**',
    '.git/**',
    '**/*.sqlite',
    '**/*.sqlite-*',
    '**/*.xlsx',
    '**/*.xls',
    '**/.DS_Store',
  ],
});

archive.finalize();
