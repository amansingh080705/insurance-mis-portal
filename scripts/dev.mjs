import { spawn } from 'node:child_process';

const children = [
  spawn(process.execPath, ['server/index.mjs'], { stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' }),
];
let shuttingDown = false;

function stopChildren(signal = 'SIGTERM') {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null) child.kill(signal);
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => stopChildren(signal));
}

for (const child of children) {
  child.on('error', (error) => {
    console.error('Could not start a development process:', error);
    stopChildren();
    process.exitCode = 1;
  });
  child.on('exit', (code) => {
    if (!shuttingDown) {
      stopChildren();
      process.exitCode = code ?? 1;
    }
  });
}
