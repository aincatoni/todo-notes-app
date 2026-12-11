import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

interface AuditFinding {
  rule: string;
  file: string;
  line: number;
  detail: string;
}

const ROOT_DIR = process.cwd();
const SRC_DIR = join(ROOT_DIR, 'src');
const APP_JSON_PATH = join(ROOT_DIR, 'app.json');

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx']);
const ALLOWED_CONSOLE_FILES = new Set(['src/adapters/devLogger.ts']);

const CONSOLE_CALL_REGEX = /\bconsole\.(log|info|warn|error|debug)\s*\(/g;
const INSECURE_HTTP_REGEX = /http:\/\/[^\s'"`)]+/gi;
const PRIVATE_KEY_REGEX = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
const HARDCODED_JWT_REGEX = /['"`]eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}['"`]/;
const HARDCODED_BEARER_REGEX = /['"`]Bearer\s+[A-Za-z0-9._-]{8,}['"`]/;
const API_KEY_ASSIGN_REGEX =
  /\b(?:API_KEY|SECRET_KEY|PRIVATE_KEY|JWT_SECRET)\s*[:=]\s*['"`][^'"`]{8,}['"`]/;

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      if (entry === '__tests__' || entry === 'node_modules') {
        continue;
      }
      results.push(...collectSourceFiles(fullPath));
    } else if (stat.isFile()) {
      const dotIdx = entry.lastIndexOf('.');
      const ext = dotIdx >= 0 ? entry.slice(dotIdx) : '';
      if (SOURCE_EXTENSIONS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

function scanSourceFile(filePath: string): AuditFinding[] {
  const relPath = relative(ROOT_DIR, filePath).replaceAll('\\', '/');
  const content = readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const findings: AuditFinding[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i];
    const lineNumber = i + 1;

    if (!ALLOWED_CONSOLE_FILES.has(relPath) && CONSOLE_CALL_REGEX.test(lineText)) {
      findings.push({
        rule: 'NO_CONSOLE_IN_SRC',
        file: relPath,
        line: lineNumber,
        detail: `Uso directo de console.* fuera de devLogger: ${lineText.trim()}`,
      });
    }
    CONSOLE_CALL_REGEX.lastIndex = 0;

    if (INSECURE_HTTP_REGEX.test(lineText)) {
      findings.push({
        rule: 'NO_INSECURE_HTTP',
        file: relPath,
        line: lineNumber,
        detail: `URL HTTP insegura detectada: ${lineText.trim()}`,
      });
    }
    INSECURE_HTTP_REGEX.lastIndex = 0;

    if (
      PRIVATE_KEY_REGEX.test(lineText) ||
      HARDCODED_JWT_REGEX.test(lineText) ||
      HARDCODED_BEARER_REGEX.test(lineText) ||
      API_KEY_ASSIGN_REGEX.test(lineText)
    ) {
      findings.push({
        rule: 'NO_HARDCODED_SECRETS',
        file: relPath,
        line: lineNumber,
        detail: 'Posible secreto o credencial hardcodeada detectada',
      });
    }

    if (
      relPath === 'src/storage/taskStorage.ts' &&
      /\bpassword\s*:/.test(lineText) &&
      !lineText.includes('passwordHash')
    ) {
      findings.push({
        rule: 'NO_PLAINTEXT_PASSWORD_STORAGE',
        file: relPath,
        line: lineNumber,
        detail: `Escritura potencial de password en texto plano: ${lineText.trim()}`,
      });
    }
  }

  return findings;
}

function auditAppJson(): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const raw = readFileSync(APP_JSON_PATH, 'utf8');
  const parsed = JSON.parse(raw) as {
    expo?: {
      ios?: { bundleIdentifier?: string; infoPlist?: Record<string, unknown> };
      android?: { package?: string; permissions?: string[] };
      plugins?: unknown[];
    };
  };

  if (!parsed.expo?.ios?.bundleIdentifier) {
    findings.push({
      rule: 'APP_CONFIG_NATIVE_ID',
      file: 'app.json',
      line: 1,
      detail: 'Falta expo.ios.bundleIdentifier en app.json',
    });
  }

  if (!parsed.expo?.android?.package) {
    findings.push({
      rule: 'APP_CONFIG_NATIVE_ID',
      file: 'app.json',
      line: 1,
      detail: 'Falta expo.android.package en app.json',
    });
  }

  const forbiddenBgTokens = [
    'ACCESS_BACKGROUND_LOCATION',
    'NSLocationAlwaysAndWhenInUseUsageDescription',
    'NSLocationAlwaysUsageDescription',
    'locationAlwaysPermission',
    'isAndroidBackgroundLocationEnabled',
  ];
  const lines = raw.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    for (const token of forbiddenBgTokens) {
      if (lines[i].includes(token)) {
        findings.push({
          rule: 'NO_BACKGROUND_LOCATION_R25',
          file: 'app.json',
          line: i + 1,
          detail: `Permiso de ubicación en segundo plano prohibido por R25: ${token}`,
        });
      }
    }
  }

  return findings;
}

function main(): void {
  const files = collectSourceFiles(SRC_DIR);
  const findings: AuditFinding[] = [];

  for (const file of files) {
    findings.push(...scanSourceFile(file));
  }
  findings.push(...auditAppJson());

  if (findings.length > 0) {
    console.error(
      `[audit:security] FAIL — ${findings.length} hallazgo(s) encontrado(s):`
    );
    for (const f of findings) {
      console.error(`  - [${f.rule}] ${f.file}:${f.line} -> ${f.detail}`);
    }
    process.exit(1);
  }

  console.log(
    `[audit:security] PASS — ${files.length} archivos en src/ y app.json auditados con 0 hallazgos.`
  );
}

main();
