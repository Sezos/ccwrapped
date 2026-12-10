#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { type AppDeps, run } from './app.js';
import { openCommand } from './open.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

function openUrl(url: string): Promise<void> {
  const { cmd, args, options } = openCommand(process.platform, url);
  return new Promise((resolve, reject) => {
    execFile(cmd, args, options, (err) => (err ? reject(err) : resolve()));
  });
}

const deps: AppDeps = {
  stdout: process.stdout,
  stderr: process.stderr,
  env: process.env,
  home: homedir(),
  version: pkg.version,
  now: () => new Date(),
  openUrl,
};

process.exitCode = await run(process.argv.slice(2), deps);
