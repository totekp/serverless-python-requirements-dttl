const { spawn: spawnProcess } = require('node:child_process');

module.exports = function spawn(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnProcess(command, args, {
      ...options,
      encoding: undefined,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const stdout = [];
    const stderr = [];

    child.stdout.on('data', (chunk) => stdout.push(chunk));
    child.stderr.on('data', (chunk) => stderr.push(chunk));

    child.on('error', (error) => {
      error.stdoutBuffer = Buffer.concat(stdout);
      error.stderrBuffer = Buffer.concat([
        ...stderr,
        Buffer.from(error.message),
      ]);
      reject(error);
    });

    child.on('close', (code, signal) => {
      const result = {
        code,
        signal,
        stdoutBuffer: Buffer.concat(stdout),
        stderrBuffer: Buffer.concat(stderr),
      };
      if (code === 0) {
        resolve(result);
        return;
      }

      const error = new Error(
        `Command failed with exit code ${code}: ${command} ${args.join(' ')}`
      );
      Object.assign(error, result);
      reject(error);
    });
  });
};
