import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * 由模块 URL 推导项目根目录。
 *
 * 不能用 `new URL(import.meta.url).pathname`：`pathname` 会把中文等非 ASCII
 * 字符百分号编码（中文 → %E4%B8%AD%E6%96%87），Windows 上还会保留前导斜杠
 * 并打乱盘符，导致根目录解析到不存在的路径。`fileURLToPath` 会正确解码，
 * 并在 Windows 上还原盘符与反斜杠。
 */
export function rootFromImportMeta(importMetaUrl) {
  return path.resolve(path.dirname(fileURLToPath(importMetaUrl)), '..');
}

/** 本项目根目录（scripts/ 的上一级），可位于含中文、空格等字符的路径下。 */
export const projectRoot = rootFromImportMeta(import.meta.url);

/**
 * 判断当前模块是否被 `node script.mjs` 直接执行，而不是被 import。
 *
 * 不要用 `import.meta.url === \`file://${process.argv[1]}\``：中文路径会被
 * 百分号编码，Windows 的 `file://` 拼接也会漏掉盘符前的斜杠，比较永远不成立，
 * 入口脚本会静默不执行。
 */
export function isMainModule(importMetaUrl = import.meta.url, entry = process.argv[1]) {
  if (!entry) return false;
  try {
    return realpathSync(fileURLToPath(importMetaUrl)) === realpathSync(entry);
  } catch {
    // 文件不存在或无法解析时退回到 URL 比较。
    return new URL(importMetaUrl).href === pathToFileURL(path.resolve(entry)).href;
  }
}
