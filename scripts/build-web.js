const fs = require('node:fs');
const path = require('node:path');

const COPY_FILES = [
  'index.html',
  'service-worker.js'
];
const COPY_DIRS = [
  'web',
  'config',
  'utils'
];

function copyDirectory(source, destination) {
  fs.cpSync(source, destination, { recursive: true });
}

function buildWeb({ projectRoot, outDir }) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const file of COPY_FILES) {
    fs.copyFileSync(
      path.join(projectRoot, file),
      path.join(outDir, file)
    );
  }
  for (const directory of COPY_DIRS) {
    copyDirectory(
      path.join(projectRoot, directory),
      path.join(outDir, directory)
    );
  }
}

if (require.main === module) {
  buildWeb({
    projectRoot: path.resolve(__dirname, '..'),
    outDir: path.resolve(__dirname, '..', 'dist-web')
  });
}

module.exports = { buildWeb };
