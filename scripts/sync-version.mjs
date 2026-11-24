#!/usr/bin/env node
/**
 * Synchronizes semantic version and build metadata across:
 * - version.json
 * - package.json
 * - src-tauri/Cargo.toml
 * - src-tauri/tauri.conf.json
 * - src/data/releaseInfo.ts
 */

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const versionJsonPath = path.join(root, 'version.json');
const pkgJsonPath = path.join(root, 'package.json');
const cargoTomlPath = path.join(root, 'src-tauri', 'Cargo.toml');
const tauriConfPath = path.join(root, 'src-tauri', 'tauri.conf.json');
const releaseInfoPath = path.join(root, 'src', 'data', 'releaseInfo.ts');

const args = process.argv.slice(2);
const versionJson = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--version' && args[i + 1]) {
    versionJson.version = args[i + 1];
    i += 1;
  } else if (args[i] === '--build' && args[i + 1]) {
    versionJson.buildNumber = Number.parseInt(args[i + 1], 10);
    i += 1;
  } else if (args[i] === '--channel' && args[i + 1]) {
    versionJson.channel = args[i + 1];
    i += 1;
  }
}

if (!/^\d+\.\d+\.\d+$/.test(versionJson.version)) {
  console.error(`Invalid semantic version '${versionJson.version}'. Expected MAJOR.MINOR.PATCH.`);
  process.exit(1);
}

fs.writeFileSync(versionJsonPath, JSON.stringify(versionJson, null, 2) + '\n');

// 1. Update package.json
const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
pkg.name = versionJson.packageName;
pkg.version = versionJson.version;
fs.writeFileSync(pkgJsonPath, JSON.stringify(pkg, null, 2) + '\n');

// 2. Update src-tauri/Cargo.toml [package] version
let cargo = fs.readFileSync(cargoTomlPath, 'utf8');
cargo = cargo.replace(/^version\s*=\s*"[^"]+"/m, `version = "${versionJson.version}"`);
fs.writeFileSync(cargoTomlPath, cargo);

// 3. Update src-tauri/tauri.conf.json
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
tauriConf.productName = versionJson.productName;
tauriConf.version = versionJson.version;
tauriConf.identifier = versionJson.identifier;
fs.writeFileSync(tauriConfPath, JSON.stringify(tauriConf, null, 2) + '\n');

// 4. Update src/data/releaseInfo.ts metadata constants if present
if (fs.existsSync(releaseInfoPath)) {
  let rel = fs.readFileSync(releaseInfoPath, 'utf8');
  rel = rel
    .replace(/APP_VERSION\s*=\s*'[^']*'/, `APP_VERSION = '${versionJson.version}'`)
    .replace(/BUILD_NUMBER\s*=\s*\d+/, `BUILD_NUMBER = ${versionJson.buildNumber}`)
    .replace(/RELEASE_DATE\s*=\s*'[^']*'/, `RELEASE_DATE = '${versionJson.releaseDate}'`);
  fs.writeFileSync(releaseInfoPath, rel);
}

console.log(
  `Synchronized ${versionJson.productName} (${versionJson.identifier}) to v${versionJson.version} (build ${versionJson.buildNumber}).`
);
