#!/usr/bin/env node
'use strict';
// Packages Fizexte into dist/, without extra npm packages: it downloads the Electron runtime for the
// target (with the downloader the electron package already depends on, checked against its checksums),
// puts the app in its resources/app folder, renames the executable and archives the result.
// node_modules/electron/dist, which `npm start` uses, is never touched.
//   Ex.:
//   npm run package                                  
//   ELECTRON_INSTALL_ARCH=arm64 npm run package  
//
// Output: dist/Fizexte-<version>-<os>-<arch>.zip (Windows, macOS) or .tar.gz (Linux).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ELECTRON_PKG = path.join(ROOT, 'node_modules', 'electron');
const pkg = require('../package.json');

// The same variables Electron's installer reads, so the name matches the runtime it downloaded.
const platform = process.env.ELECTRON_INSTALL_PLATFORM || process.env.npm_config_platform || process.platform;
const arch = process.env.ELECTRON_INSTALL_ARCH || process.env.npm_config_arch || process.arch;
const OS_NAMES = { linux: 'linux', win32: 'windows', darwin: 'macos' };
if (!OS_NAMES[platform]) throw new Error(`Unsupported platform: ${platform}`);

const NAME = `${pkg.productName}-${pkg.version}-${OS_NAMES[platform]}-${arch}`;
const OUT = path.join(DIST, NAME);
let ELECTRON_DIST; // the unpacked runtime for this target, set by fetchRuntime()

/** Downloads (or reuses) the Electron runtime for the target and unpacks it under dist/.runtime/. */
async function fetchRuntime() {
  if (!fs.existsSync(path.join(ELECTRON_PKG, 'package.json'))) throw new Error('Electron is not installed: run npm install first.');
  const { version } = require(path.join(ELECTRON_PKG, 'package.json'));
  const dir = path.join(DIST, '.runtime', `electron-${version}-${platform}-${arch}`);
  if (fs.existsSync(path.join(dir, 'version'))) return dir;

  const fromElectron = (id) => require(require.resolve(id, { paths: [ELECTRON_PKG] }));
  const { downloadArtifact } = fromElectron('@electron/get');
  const { extract } = fromElectron('@electron-internal/extract-zip');
  const zip = await downloadArtifact({
    version, platform, arch, artifactName: 'electron',
    checksums: require(path.join(ELECTRON_PKG, 'checksums.json')),
  });
  const tmp = `${dir}.tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  await extract(zip, { dir: tmp });
  fs.renameSync(tmp, dir);
  return dir;
}

/** Files the app needs at run time: the source and a trimmed package.json (no scripts or devDependencies). */
function copyApp(appDir) {
  fs.mkdirSync(appDir, { recursive: true });
  fs.cpSync(path.join(ROOT, 'src'), path.join(appDir, 'src'), { recursive: true });
  const { name, productName, version, description, main, desktopName } = pkg;
  fs.writeFileSync(path.join(appDir, 'package.json'), `${JSON.stringify({ name, productName, version, description, main, desktopName }, null, 2)}\n`);
}

const run = (cmd, args, cwd = DIST) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

/* ───────── per platform ───────── */

const LINUX_LAUNCHER = `#!/bin/sh
# Starts Fizexte. Chromium's sandbox needs either unprivileged user namespaces or a chrome-sandbox
# helper owned by root with mode 4755. When neither is available (for example on Ubuntu 24.04,
# which restricts user namespaces), start without the sandbox instead of crashing.
HERE="$(dirname "$(readlink -f "$0")")"
sandbox_available() {
  [ "$(stat -c %u "$HERE/chrome-sandbox" 2>/dev/null)" = 0 ] && [ -u "$HERE/chrome-sandbox" ] && return 0
  [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = 1 ] && return 1
  [ "$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null)" = 0 ] && return 1
  [ "$(cat /proc/sys/user/max_user_namespaces 2>/dev/null)" = 0 ] && return 1
  return 0
}
if sandbox_available; then exec "$HERE/fizexte-bin" "$@"; fi
exec "$HERE/fizexte-bin" --no-sandbox "$@"
`;

// Desktops don't run a shell script on a double click, so this adds Fizexte to the applications menu
// (a .desktop entry with the icon, for this user only): from there it opens with a click or can be pinned to the dock.
const LINUX_INSTALLER = `#!/bin/sh
# Adds Fizexte to your applications menu, pointing at this folder. Nothing else is copied and no admin
# rights are needed. Run it again after moving the folder.   ./install.sh --uninstall   removes it.
set -e
HERE="$(dirname "$(readlink -f "$0")")"
DATA="$XDG_DATA_HOME"
[ -n "$DATA" ] || DATA="$HOME/.local/share"
ENTRY="$DATA/applications/fizexte.desktop"
ICON="$DATA/icons/hicolor/512x512/apps/fizexte.png"

if [ "$1" = "--uninstall" ]; then
  rm -f "$ENTRY" "$ICON"
  update-desktop-database "$DATA/applications" 2>/dev/null || true
  echo "Fizexte was removed from the applications menu. Your data was kept."
  exit 0
fi

# Exec= quoting (Desktop Entry spec): backslash before " \` $ \\, then every backslash doubled, and % as %%.
EXEC=$(printf '%s' "$HERE/fizexte" | sed -e 's/["$\\x60\\\\]/\\\\&/g' -e 's/\\\\/\\\\\\\\/g' -e 's/%/%%/g')

mkdir -p "$(dirname "$ENTRY")" "$(dirname "$ICON")"
cp "$HERE/resources/app/src/assets/icon.png" "$ICON"
cat > "$ENTRY" <<EOF
[Desktop Entry]
Type=Application
Name=Fizexte
Comment=Focus timer
Comment[pt_BR]=Temporizador de foco
Exec="$EXEC"
Icon=fizexte
Terminal=false
Categories=Utility;
StartupWMClass=fizexte
EOF
update-desktop-database "$DATA/applications" 2>/dev/null || true
echo "Fizexte was added to the applications menu."
`;

function packageLinux() {
  fs.cpSync(ELECTRON_DIST, OUT, { recursive: true, verbatimSymlinks: true });
  fs.renameSync(path.join(OUT, 'electron'), path.join(OUT, 'fizexte-bin'));
  fs.writeFileSync(path.join(OUT, 'fizexte'), LINUX_LAUNCHER, { mode: 0o755 });
  fs.writeFileSync(path.join(OUT, 'install.sh'), LINUX_INSTALLER, { mode: 0o755 });
  fs.rmSync(path.join(OUT, 'resources', 'default_app.asar'), { force: true });
  copyApp(path.join(OUT, 'resources', 'app'));
  run('tar', ['-czf', `${NAME}.tar.gz`, NAME]);
  return `${NAME}.tar.gz`;
}

function packageWindows() {
  fs.cpSync(ELECTRON_DIST, OUT, { recursive: true });
  fs.renameSync(path.join(OUT, 'electron.exe'), path.join(OUT, `${pkg.productName}.exe`));
  fs.rmSync(path.join(OUT, 'resources', 'default_app.asar'), { force: true });
  copyApp(path.join(OUT, 'resources', 'app'));
  // Windows' own bsdtar (Windows 10 and later) writes zip files; Git's GNU tar, which may come first on PATH, can't.
  const windowsTar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  run(windowsTar, ['-a', '-c', '-f', `${NAME}.zip`, NAME]);
  return `${NAME}.zip`;
}

function packageMac() {
  const bundle = path.join(OUT, `${pkg.productName}.app`);
  fs.mkdirSync(OUT, { recursive: true });
  run('ditto', [path.join(ELECTRON_DIST, 'Electron.app'), bundle]); // keeps the frameworks' symlinks and attributes
  const resources = path.join(bundle, 'Contents', 'Resources');
  fs.rmSync(path.join(resources, 'default_app.asar'), { force: true });
  copyApp(path.join(resources, 'app'));
  const plist = path.join(bundle, 'Contents', 'Info.plist');
  for (const [key, value] of [
    ['CFBundleName', pkg.productName],
    ['CFBundleDisplayName', pkg.productName],
    ['CFBundleIdentifier', 'io.github.caioopr.fizexte'],
    ['CFBundleShortVersionString', pkg.version],
    ['CFBundleVersion', pkg.version],
  ]) run('plutil', ['-replace', key, '-string', value, plist]);
  // The changes above break Electron's signature; sign again ad hoc so Apple silicon Macs will run it.
  run('codesign', ['--force', '--deep', '--sign', '-', bundle]);
  run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', `${pkg.productName}.app`, path.join(DIST, `${NAME}.zip`)], OUT);
  return `${NAME}.zip`;
}

/* ───────── main ───────── */

(async () => {
  fs.mkdirSync(DIST, { recursive: true });
  ELECTRON_DIST = await fetchRuntime();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.rmSync(OUT + (platform === 'linux' ? '.tar.gz' : '.zip'), { force: true });
  const archive = { linux: packageLinux, win32: packageWindows, darwin: packageMac }[platform]();
  console.log(`Packaged ${path.join('dist', archive)}`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
