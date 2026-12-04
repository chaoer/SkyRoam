import { readFile, readdir, access, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';

const TYPES = new Set(['webgl', '3dgs', 'video', 'html']);
const STATUSES = new Set(['live', 'preview', 'draft']);
const ABSOLUTE_REF =
  /(?:src|href|action)\s*=\s*["']\/(?!\/)|url\(\s*["']?\/(?!\/)|from\s+["']\/(?!\/)|import\s*\(\s*["']\/(?!\/)/;

async function walk(dir, out = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else out.push(full);
  }
  return out;
}

async function exists(file) {
  try {
    await access(file, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function fail(errors, file, message) {
  errors.push(`${path.relative(process.cwd(), file)}: ${message}`);
}

export async function validateScenes(root) {
  const scenesDir = path.join(root, 'public', 'scenes');
  const files = (await walk(scenesDir)).filter(
    (f) => path.basename(f) === 'meta.json' && !f.includes(`${path.sep}_shared${path.sep}`),
  );
  const errors = [];
  const warnings = [];
  const seenIds = new Map();

  for (const metaFile of files) {
    const folder = path.dirname(metaFile);
    let meta;
    try {
      meta = JSON.parse(await readFile(metaFile, 'utf8'));
    } catch (err) {
      fail(errors, metaFile, `JSON 解析失败：${err.message}`);
      continue;
    }
    const rel = path.relative(scenesDir, folder);
    const segments = rel.split(path.sep);

    if (meta.schemaVersion !== 1) fail(errors, metaFile, 'schemaVersion 必须为 1');
    if (typeof meta.id !== 'string' || !/^[a-z0-9-]+$/.test(meta.id)) {
      fail(errors, metaFile, 'id 必须是小写字母、数字、连字符');
    } else if (meta.id !== path.basename(folder)) {
      fail(errors, metaFile, `id "${meta.id}" 必须与文件夹名 "${path.basename(folder)}" 一致`);
    } else {
      if (seenIds.has(meta.id)) fail(errors, metaFile, `id 与 ${seenIds.get(meta.id)} 重复`);
      else seenIds.set(meta.id, rel);
    }
    if (!meta.name?.zh) fail(errors, metaFile, '缺少 name.zh');
    if (!meta.name?.en) warnings.push(`${rel}: 建议补充 name.en`);
    if (!TYPES.has(meta.type)) fail(errors, metaFile, `type 必须是 ${[...TYPES].join(' / ')}`);
    if (meta.status && !STATUSES.has(meta.status)) {
      fail(errors, metaFile, 'status 必须是 live / preview / draft');
    }

    const lat = Number(meta.coords?.lat);
    const lon = Number(meta.coords?.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) fail(errors, metaFile, 'coords.lat 非法');
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) fail(errors, metaFile, 'coords.lon 非法');

    const admin = meta.admin ?? {};
    for (const key of ['continent', 'countryISO', 'province', 'city', 'county']) {
      if (!admin[key]) fail(errors, metaFile, `admin.${key} 缺失`);
    }
    if (!/^[A-Z]{2}$/.test(admin.countryISO ?? '')) {
      fail(errors, metaFile, 'admin.countryISO 必须是两位大写国家码（如 CN）');
    }
    if (!Array.isArray(meta.adminNames?.zh) || meta.adminNames.zh.length !== 5) {
      fail(errors, metaFile, 'adminNames.zh 必须是 5 级中文名数组');
    }
    if (!Array.isArray(meta.adminNames?.en) || meta.adminNames.en.length !== 5) {
      fail(errors, metaFile, 'adminNames.en 必须是 5 级英文名数组');
    }

    const entry = meta.entry ?? 'index.html';
    if (path.isAbsolute(entry) || entry.includes('..')) {
      fail(errors, metaFile, 'entry 必须是场景文件夹内的相对路径');
    } else if (!(await exists(path.join(folder, entry)))) {
      fail(errors, metaFile, `入口文件不存在：${entry}`);
    }
    if (meta.thumbnail) {
      if (path.isAbsolute(meta.thumbnail) || meta.thumbnail.includes('..')) {
        fail(errors, metaFile, 'thumbnail 必须是相对路径');
      } else if (!(await exists(path.join(folder, meta.thumbnail)))) {
        fail(errors, metaFile, `缩略图不存在：${meta.thumbnail}`);
      }
    }
    if (!meta.license?.code || !meta.license?.attribution) {
      fail(errors, metaFile, 'license.code 与 license.attribution 必填');
    }
    if (meta.clarityRadiusKm !== undefined && !(meta.clarityRadiusKm > 0)) {
      fail(errors, metaFile, 'clarityRadiusKm 必须是正数');
    }

    if (segments.length !== 5) {
      warnings.push(`${rel}: 官方场景建议使用 5 级目录（洲/国/省/市/场景）`);
    }

    // 资源体积与绝对路径检查
    const sceneFiles = await walk(folder);
    let bytes = 0;
    for (const file of sceneFiles) {
      const info = await stat(file);
      bytes += info.size;
      if (info.size > 20 * 1024 * 1024 && !meta.assets?.baseUrl) {
        warnings.push(`${path.relative(root, file)} 超过 20MB，建议通过 assets.baseUrl 外链`);
      }
      if (/\.(html|js|css)$/.test(file) && !/[\\/]vendor[\\/]/.test(file)) {
        const text = await readFile(file, 'utf8');
        if (ABSOLUTE_REF.test(text)) {
          fail(errors, file, '检测到以 / 开头的绝对路径（子路径部署会 404，请改为相对路径）');
        }
      }
    }
    if (bytes > 10 * 1024 * 1024) {
      warnings.push(`${rel}: 场景体积 ${(bytes / 1024 / 1024).toFixed(1)}MB，建议压缩或外链大文件`);
    }
  }

  // README 与 manifest 一致性
  const readmeFile = path.join(root, 'README.md');
  if (await exists(readmeFile)) {
    const readme = await readFile(readmeFile, 'utf8');
    for (const metaFile of files) {
      const folder = path.dirname(metaFile);
      const rel = path.relative(scenesDir, folder);
      const id = path.basename(folder);
      if (!readme.includes(id)) errors.push(`README.md 未列出场景 "${id}"（${rel}）`);
    }
  } else {
    warnings.push('缺少 README.md，跳过景点清单一致性检查');
  }

  for (const warning of warnings) console.warn(`[validate] 提示：${warning}`);
  if (errors.length) {
    for (const error of errors) console.error(`[validate] 错误：${error}`);
    console.error(`[validate] 未通过：${errors.length} 个错误，${files.length} 个场景`);
    return false;
  }
  console.log(`[validate] 通过：${files.length} 个场景全部合规`);
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const ok = await validateScenes(root);
  process.exitCode = ok ? 0 : 1;
}
