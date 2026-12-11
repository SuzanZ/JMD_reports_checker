import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const OFFLINE_DIST = path.join(ROOT, 'dist-offline');
const DOWNLOADS_DIR = path.join(ROOT, 'public', 'downloads');
const META_FILE = path.join(ROOT, 'src', 'data', 'setupPackageMeta.ts');

// Pure-Node PKZIP creator (DEFLATE level 9, UTF-8 filenames, Unix mode preserved)
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getUTCFullYear());
  const dosTime =
    ((date.getUTCHours() & 0x1f) << 11) |
    ((date.getUTCMinutes() & 0x3f) << 5) |
    ((Math.floor(date.getUTCSeconds() / 2)) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getUTCMonth() + 1) & 0x0f) << 5) |
    (date.getUTCDate() & 0x1f);
  return { dosTime, dosDate };
}

function createZipBuffer(entries) {
  const now = new Date();
  const { dosTime, dosDate } = toDosTimeDate(now);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const isDir = Boolean(entry.isDirectory) || entry.name.endsWith('/');
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = isDir
      ? Buffer.alloc(0)
      : Buffer.isBuffer(entry.content)
        ? entry.content
        : Buffer.from(entry.content, 'utf8');
    const deflatedBuf = isDir ? Buffer.alloc(0) : zlib.deflateRawSync(rawBuf, { level: 9 });
    // Use STORED (0) for directories or when DEFLATE does not shrink the file
    const useDeflate = !isDir && deflatedBuf.length < rawBuf.length;
    const compBuf = useDeflate ? deflatedBuf : rawBuf;
    const compressionMethod = useDeflate ? 8 : 0;
    const crc = isDir ? 0 : crc32(rawBuf);
    const unixMode = isDir ? 0o040755 : entry.executable ? 0o100755 : 0o100644;
    const dosAttr = isDir ? 0x10 : 0x20;
    const externalAttr = (((unixMode << 16) >>> 0) | dosAttr) >>> 0;

    // Local File Header (30 bytes + name)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed: 2.0
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lfh.writeUInt16LE(compressionMethod, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, compBuf);

    // Central Directory Header (46 bytes + name)
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE((3 << 8) | 20, 4); // Unix + v2.0 (with DOS attrs in low byte)
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(compressionMethod, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(compBuf.length, 20);
    cdh.writeUInt32LE(rawBuf.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(externalAttr, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + compBuf.length;
  }

  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function buildInstallWindowsBat() {
  return [
    '@echo off',
    'setlocal EnableExtensions',
    'title JMD ICAO-MET Compliance ^& Validation Suite - Windows Setup',
    'echo ====================================================================',
    'echo   Jordan Meteorological Department (JMD)',
    'echo   ICAO-MET Compliance ^& Validation Suite - PC Setup Installer',
    'echo   Standards: ICAO Annex 3 (21st Ed.) ^& PANS-MET (Doc 10157, 2025)',
    'echo ====================================================================',
    'echo.',
    'set "SRC_DIR=%~dp0"',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\JMD-ICAO-MET-Suite"',
    'set "APP_FILE=%INSTALL_DIR%\\JMD-ICAO-MET-Suite.html"',
    'set "ICON_FILE=%INSTALL_DIR%\\favicon.ico"',
    'set "LAUNCHER_VBS=%INSTALL_DIR%\\Launch-JMD-ICAO-MET.vbs"',
    '',
    'if not exist "%SRC_DIR%JMD-ICAO-MET-Suite.html" (',
    '  echo [ERROR] JMD-ICAO-MET-Suite.html not found next to this installer.',
    '  echo Please extract the entire ZIP archive before running Install-Windows.bat.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo [1/4] Creating installation folder: "%INSTALL_DIR%"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    '',
    'echo [2/4] Copying offline application files...',
    'copy /Y "%SRC_DIR%JMD-ICAO-MET-Suite.html" "%APP_FILE%" >nul',
    'if exist "%SRC_DIR%favicon.ico" copy /Y "%SRC_DIR%favicon.ico" "%ICON_FILE%" >nul',
    'if exist "%SRC_DIR%README-INSTALL-EN-AR.txt" copy /Y "%SRC_DIR%README-INSTALL-EN-AR.txt" "%INSTALL_DIR%\\README-INSTALL-EN-AR.txt" >nul',
    'if exist "%SRC_DIR%Uninstall-Windows.bat" copy /Y "%SRC_DIR%Uninstall-Windows.bat" "%INSTALL_DIR%\\Uninstall-Windows.bat" >nul',
    '',
    'echo [3/4] Creating standalone desktop app launcher...',
    '> "%LAUNCHER_VBS%" echo Set sh = CreateObject("WScript.Shell")',
    '>> "%LAUNCHER_VBS%" echo Set fso = CreateObject("Scripting.FileSystemObject")',
    '>> "%LAUNCHER_VBS%" echo appPath = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%\\JMD-ICAO-MET-Suite\\JMD-ICAO-MET-Suite.html")',
    '>> "%LAUNCHER_VBS%" echo appUrl = "file:///" ^& Replace(appPath, "\\", "/")',
    '>> "%LAUNCHER_VBS%" echo edge64 = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"',
    '>> "%LAUNCHER_VBS%" echo edge32 = "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"',
    '>> "%LAUNCHER_VBS%" echo chrome64 = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"',
    '>> "%LAUNCHER_VBS%" echo chrome32 = "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"',
    '>> "%LAUNCHER_VBS%" echo If fso.FileExists(edge64) Then',
    '>> "%LAUNCHER_VBS%" echo   sh.Run """" ^& edge64 ^& """ --app=""" ^& appUrl ^& """", 1, False',
    '>> "%LAUNCHER_VBS%" echo ElseIf fso.FileExists(edge32) Then',
    '>> "%LAUNCHER_VBS%" echo   sh.Run """" ^& edge32 ^& """ --app=""" ^& appUrl ^& """", 1, False',
    '>> "%LAUNCHER_VBS%" echo ElseIf fso.FileExists(chrome64) Then',
    '>> "%LAUNCHER_VBS%" echo   sh.Run """" ^& chrome64 ^& """ --app=""" ^& appUrl ^& """", 1, False',
    '>> "%LAUNCHER_VBS%" echo ElseIf fso.FileExists(chrome32) Then',
    '>> "%LAUNCHER_VBS%" echo   sh.Run """" ^& chrome32 ^& """ --app=""" ^& appUrl ^& """", 1, False',
    '>> "%LAUNCHER_VBS%" echo Else',
    '>> "%LAUNCHER_VBS%" echo   sh.Run """" ^& appPath ^& """", 1, False',
    '>> "%LAUNCHER_VBS%" echo End If',
    '',
    'echo [4/4] Creating Desktop and Start Menu shortcuts...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $d = [Environment]::GetFolderPath(\'Desktop\'); $sm = Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'JMD ICAO-MET Suite\'; New-Item -ItemType Directory -Force -Path $sm | Out-Null; foreach ($p in @((Join-Path $d \'JMD ICAO-MET Suite.lnk\'), (Join-Path $sm \'JMD ICAO-MET Suite.lnk\'))) { $s = $ws.CreateShortcut($p); $s.TargetPath = \'wscript.exe\'; $s.Arguments = \'\"%LAUNCHER_VBS%\"\'; $s.WorkingDirectory = \'%INSTALL_DIR%\'; $s.Description = \'JMD ICAO-MET Compliance and Validation Suite\'; if (Test-Path \'%ICON_FILE%\') { $s.IconLocation = \'%ICON_FILE%,0\' }; $s.Save() }"',
    '',
    'echo.',
    'echo ====================================================================',
    'echo   Installation Complete! (Works 100%% offline on this PC)',
    'echo   Desktop Shortcut: "JMD ICAO-MET Suite"',
    'echo   Install Location: %INSTALL_DIR%',
    'echo ====================================================================',
    'echo.',
    'echo Launching JMD ICAO-MET Compliance ^& Validation Suite...',
    'start "" wscript.exe "%LAUNCHER_VBS%"',
    'pause',
  ].join('\r\n');
}

function buildUninstallWindowsBat() {
  return [
    '@echo off',
    'setlocal',
    'title Uninstall JMD ICAO-MET Compliance ^& Validation Suite',
    'echo Removing JMD ICAO-MET Compliance ^& Validation Suite from this PC...',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\JMD-ICAO-MET-Suite"',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$d = [Environment]::GetFolderPath(\'Desktop\'); $sm = Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'JMD ICAO-MET Suite\'; Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d \'JMD ICAO-MET Suite.lnk\'); Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $sm"',
    'if exist "%INSTALL_DIR%" rmdir /S /Q "%INSTALL_DIR%"',
    'echo Uninstall complete.',
    'pause',
  ].join('\r\n');
}

function buildInstallUnixSh() {
  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    '',
    'echo "===================================================================="',
    'echo "  Jordan Meteorological Department (JMD)"',
    'echo "  ICAO-MET Compliance & Validation Suite - macOS / Linux Installer"',
    'echo "===================================================================="',
    '',
    'SRC_DIR="$(cd "$(dirname "$0")" && pwd)"',
    'if [ ! -f "$SRC_DIR/JMD-ICAO-MET-Suite.html" ]; then',
    '  echo "[ERROR] JMD-ICAO-MET-Suite.html not found next to this script."',
    '  exit 1',
    'fi',
    '',
    'OS_NAME="$(uname -s)"',
    'if [ "$OS_NAME" = "Darwin" ]; then',
    '  INSTALL_DIR="$HOME/Applications/JMD-ICAO-MET-Suite"',
    '  mkdir -p "$INSTALL_DIR"',
    '  cp "$SRC_DIR/JMD-ICAO-MET-Suite.html" "$INSTALL_DIR/JMD-ICAO-MET-Suite.html"',
    '  [ -f "$SRC_DIR/icon.svg" ] && cp "$SRC_DIR/icon.svg" "$INSTALL_DIR/icon.svg"',
    '  [ -f "$SRC_DIR/README-INSTALL-EN-AR.txt" ] && cp "$SRC_DIR/README-INSTALL-EN-AR.txt" "$INSTALL_DIR/README-INSTALL-EN-AR.txt"',
    '  LAUNCHER="$INSTALL_DIR/Launch-JMD-ICAO-MET.command"',
    '  cat > "$LAUNCHER" << \'EOF\'',
    '#!/usr/bin/env bash',
    'open "$HOME/Applications/JMD-ICAO-MET-Suite/JMD-ICAO-MET-Suite.html"',
    'EOF',
    '  chmod +x "$LAUNCHER"',
    '  echo "Installed to: $INSTALL_DIR"',
    '  echo "Double-click Launch-JMD-ICAO-MET.command or JMD-ICAO-MET-Suite.html to open."',
    '  open "$INSTALL_DIR/JMD-ICAO-MET-Suite.html" || true',
    'else',
    '  INSTALL_DIR="$HOME/.local/share/jmd-icao-met-suite"',
    '  APPS_DIR="$HOME/.local/share/applications"',
    '  mkdir -p "$INSTALL_DIR" "$APPS_DIR"',
    '  cp "$SRC_DIR/JMD-ICAO-MET-Suite.html" "$INSTALL_DIR/JMD-ICAO-MET-Suite.html"',
    '  [ -f "$SRC_DIR/icon.svg" ] && cp "$SRC_DIR/icon.svg" "$INSTALL_DIR/icon.svg"',
    '  [ -f "$SRC_DIR/README-INSTALL-EN-AR.txt" ] && cp "$SRC_DIR/README-INSTALL-EN-AR.txt" "$INSTALL_DIR/README-INSTALL-EN-AR.txt"',
    '  cat > "$APPS_DIR/jmd-icao-met-suite.desktop" << EOF',
    '[Desktop Entry]',
    'Type=Application',
    'Name=JMD ICAO-MET Suite',
    'Comment=Jordan Meteorological Department ICAO Annex 3 & PANS-MET Compliance Validator',
    'Exec=xdg-open "$INSTALL_DIR/JMD-ICAO-MET-Suite.html"',
    'Icon=$INSTALL_DIR/icon.svg',
    'Terminal=false',
    'Categories=Science;Office;Utility;',
    'EOF',
    '  chmod +x "$APPS_DIR/jmd-icao-met-suite.desktop"',
    '  echo "Installed to: $INSTALL_DIR"',
    '  echo "Desktop launcher registered in Applications menu."',
    '  xdg-open "$INSTALL_DIR/JMD-ICAO-MET-Suite.html" >/dev/null 2>&1 || true',
    'fi',
  ].join('\n');
}

function buildReadmeTxt() {
  return [
    '================================================================================',
    'JORDAN METEOROLOGICAL DEPARTMENT (JMD)',
    'ICAO-MET Compliance & Validation Suite — Offline PC Setup Package',
    'Standards: ICAO Annex 3 (21st Ed., 2025), PANS-MET (Doc 10157), WMO FM 12 SYNOP',
    '================================================================================',
    '',
    'ENGLISH — INSTALLATION INSTRUCTIONS (ANY PC, 100% OFFLINE)',
    '--------------------------------------------------------------------------------',
    'Requirements: Any Windows 10/11, macOS, or Linux PC with Edge, Chrome, or Firefox.',
    'No Internet connection, No Node.js, and No Administrator privileges required.',
    '',
    '1. WINDOWS 10 / 11 (Recommended Setup):',
    '   a) Extract ALL files from JMD-ICAO-MET-Setup-Package.zip into a folder.',
    '   b) Double-click "Install-Windows.bat".',
    '   c) The installer copies the software into %LOCALAPPDATA%\\JMD-ICAO-MET-Suite,',
    '      creates a "JMD ICAO-MET Suite" Desktop & Start Menu shortcut, and launches',
    '      the software in standalone desktop window mode.',
    '   d) To remove later, run "Uninstall-Windows.bat".',
    '',
    '2. macOS / LINUX:',
    '   a) Extract the ZIP archive.',
    '   b) Open Terminal in the extracted folder and run:',
    '      chmod +x Install-macOS-Linux.sh && ./Install-macOS-Linux.sh',
    '',
    '3. PORTABLE / AIR-GAPPED WORKSTATIONS (Zero-Install):',
    '   - Simply copy "JMD-ICAO-MET-Suite.html" to any USB drive or operational PC',
    '     and double-click it to open directly in your browser.',
    '',
    'INCLUDED FILES:',
    '  - JMD-ICAO-MET-Suite.html     Complete self-contained offline software',
    '  - Install-Windows.bat         Windows Desktop & Start Menu setup installer',
    '  - Uninstall-Windows.bat       Windows clean uninstaller',
    '  - Install-macOS-Linux.sh      macOS & Linux setup script',
    '  - icon.svg / favicon.ico      Application icon assets',
    '  - README-INSTALL-EN-AR.txt    This bilingual deployment guide',
    '',
    '================================================================================',
    'العربية — تعليمات التثبيت على أي جهاز حاسوب (يعمل بالكامل دون إنترنت)',
    '================================================================================',
    'المتطلبات: أي جهاز يعمل بنظام Windows 10/11 أو macOS أو Linux مع متصفح حديث.',
    'لا يتطلب اتصالاً بالإنترنت ولا صلاحيات مسؤول (Administrator).',
    '',
    '1. التثبيت على نظام ويندوز (Windows 10 / 11):',
    '   أ) فك ضغط جميع ملفات JMD-ICAO-MET-Setup-Package.zip في مجلد على الجهاز.',
    '   ب) انقر نقراً مزدوجاً على ملف "Install-Windows.bat".',
    '   ج) سيقوم المثبّت بنسخ البرنامج محلياً وإنشاء اختصار على سطح المكتب وقائمة ابدأ',
    '      وتشغيل المنظومة كنافذة سطح مكتب مستقلة.',
    '   د) لإزالة البرنامج لاحقاً، شغّل "Uninstall-Windows.bat".',
    '',
    '2. التثبيت على نظام macOS أو Linux:',
    '   أ) فك ضغط الملف المضغوط.',
    '   ب) شغّل الأمر التالي في الطرفية (Terminal):',
    '      chmod +x Install-macOS-Linux.sh && ./Install-macOS-Linux.sh',
    '',
    '3. التشغيل المحمول المباشر (بدون تثبيت — لمحطات الرصد المعزولة):',
    '   - انسخ ملف "JMD-ICAO-MET-Suite.html" فقط إلى أي حاسوب أو ذاكرة USB',
    '     وانقر عليه نقراً مزدوجاً للعمل فوراً دون الحاجة لأي خادم أو إنترنت.',
    '================================================================================',
  ].join('\r\n');
}

console.log('[1/3] Building self-contained offline single-file edition...');
execSync('npx vite build --config vite.offline.config.ts', {
  cwd: ROOT,
  stdio: 'inherit',
});

const builtHtmlPath = path.join(OFFLINE_DIST, 'index.html');
if (!fs.existsSync(builtHtmlPath)) {
  throw new Error('Offline single-file build failed: dist-offline/index.html not found.');
}

const builtHtmlRaw = fs.readFileSync(builtHtmlPath, 'utf8');
const STANDALONE_MARKER = '<!-- JMD_OFFLINE_STANDALONE_EDITION -->';
const builtHtmlMarked = builtHtmlRaw.includes(STANDALONE_MARKER)
  ? builtHtmlRaw
  : builtHtmlRaw.replace(/<!doctype html>/i, (match) => `${match}\n${STANDALONE_MARKER}`);
const standaloneHtml = Buffer.from(builtHtmlMarked, 'utf8');
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

const standaloneOutPath = path.join(DOWNLOADS_DIR, 'JMD-ICAO-MET-Suite.html');
fs.writeFileSync(standaloneOutPath, standaloneHtml);

console.log('[2/3] Packaging cross-platform PC setup archive (.zip)...');
const iconSvgPath = path.join(ROOT, 'public', 'icon.svg');
const faviconPath = path.join(ROOT, 'public', 'favicon.ico');

const zipEntries = [
  { name: 'JMD-ICAO-MET-Setup/', isDirectory: true },
  { name: 'JMD-ICAO-MET-Setup/JMD-ICAO-MET-Suite.html', content: standaloneHtml },
  { name: 'JMD-ICAO-MET-Setup/Install-Windows.bat', content: buildInstallWindowsBat() },
  { name: 'JMD-ICAO-MET-Setup/Uninstall-Windows.bat', content: buildUninstallWindowsBat() },
  { name: 'JMD-ICAO-MET-Setup/Install-macOS-Linux.sh', content: buildInstallUnixSh(), executable: true },
  { name: 'JMD-ICAO-MET-Setup/README-INSTALL-EN-AR.txt', content: buildReadmeTxt() },
];

if (fs.existsSync(iconSvgPath)) {
  zipEntries.push({ name: 'JMD-ICAO-MET-Setup/icon.svg', content: fs.readFileSync(iconSvgPath) });
}
if (fs.existsSync(faviconPath)) {
  zipEntries.push({ name: 'JMD-ICAO-MET-Setup/favicon.ico', content: fs.readFileSync(faviconPath) });
}

const zipBuffer = createZipBuffer(zipEntries);
if (
  zipBuffer.length < 1024 ||
  zipBuffer[0] !== 0x50 ||
  zipBuffer[1] !== 0x4b ||
  zipBuffer[2] !== 0x03 ||
  zipBuffer[3] !== 0x04
) {
  throw new Error('Generated ZIP archive failed PKZIP header verification.');
}
const zipOutPath = path.join(DOWNLOADS_DIR, 'JMD-ICAO-MET-Setup-Package.zip');
fs.writeFileSync(zipOutPath, zipBuffer);

const zipSha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex');
const htmlSha256 = crypto.createHash('sha256').update(standaloneHtml).digest('hex');
const buildDateIso = new Date().toISOString().slice(0, 10);

console.log('[3/3] Updating src/data/setupPackageMeta.ts...');
const metaContent = `// Auto-generated by scripts/build-setup-package.mjs
export const SETUP_PACKAGE_META = {
  version: '2025.11.1',
  buildDate: '${buildDateIso}',
  zipFileName: 'JMD-ICAO-MET-Setup-Package.zip',
  zipUrl: '/downloads/JMD-ICAO-MET-Setup-Package.zip',
  zipSizeBytes: ${zipBuffer.length},
  zipSizeLabel: '${(zipBuffer.length / 1024).toFixed(0)} KB',
  zipSha256: '${zipSha256}',
  htmlFileName: 'JMD-ICAO-MET-Suite.html',
  htmlUrl: '/downloads/JMD-ICAO-MET-Suite.html',
  htmlSizeBytes: ${standaloneHtml.length},
  htmlSizeLabel: '${(standaloneHtml.length / 1024).toFixed(0)} KB',
  htmlSha256: '${htmlSha256}',
  includedFiles: [
    {
      name: 'JMD-ICAO-MET-Suite.html',
      roleEn: 'Complete self-contained offline software (all 15 validators + bilingual EN/AR guides)',
      roleAr: 'البرنامج الكامل المستقل للعمل دون إنترنت (جميع المدققات الـ 15 والأدلة العربية/الإنجليزية)',
    },
    {
      name: 'Install-Windows.bat',
      roleEn: 'Windows 10/11 setup wizard (installs locally + creates Desktop & Start Menu shortcuts)',
      roleAr: 'مثبّت نظام ويندوز 10/11 (يثبّت البرنامج محلياً وينشئ اختصار سطح المكتب وقائمة ابدأ)',
    },
    {
      name: 'Uninstall-Windows.bat',
      roleEn: 'Clean Windows uninstaller (removes shortcuts and local program files)',
      roleAr: 'أداة إزالة نظيفة لنظام ويندوز (تحذف الاختصارات وملفات البرنامج المحلية)',
    },
    {
      name: 'Install-macOS-Linux.sh',
      roleEn: 'macOS & Linux setup script (installs app + registers desktop launcher)',
      roleAr: 'سكربت التثبيت لأنظمة macOS و Linux مع تسجيل أيقونة التشغيل',
    },
    {
      name: 'README-INSTALL-EN-AR.txt',
      roleEn: 'Bilingual English & Arabic IT deployment guide for JMD workstations',
      roleAr: 'دليل التثبيت والنشر الميداني لمحطات إدارة الأرصاد الجوية (عربي/إنجليزي)',
    },
    {
      name: 'icon.svg & favicon.ico',
      roleEn: 'Official JMD ICAO-MET desktop shortcut icons',
      roleAr: 'أيقونات اختصار سطح المكتب الرسمية لمنظومة الأرصاد الأردنية',
    },
  ],
} as const;
`;

fs.writeFileSync(META_FILE, metaContent, 'utf8');
fs.rmSync(OFFLINE_DIST, { recursive: true, force: true });

console.log(`Setup package ready: ${zipOutPath} (${(zipBuffer.length / 1024).toFixed(1)} KB, SHA-256: ${zipSha256.slice(0, 16)}...)`);
console.log(`Standalone HTML ready: ${standaloneOutPath} (${(standaloneHtml.length / 1024).toFixed(1)} KB)`);
