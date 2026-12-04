import { copyFile, mkdir, readdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';

/** 把 three.js 的构建产物拷进 public/scenes/_shared/vendor，场景页通过 importmap 引用。 */
export async function vendorThree(root) {
  const srcDir = path.join(root, 'node_modules', 'three', 'build');
  const outDir = path.join(root, 'public', 'scenes', '_shared', 'vendor');
  try {
    await access(srcDir, constants.F_OK);
  } catch {
    console.warn('[vendor] 未找到 node_modules/three/build，跳过场景运行时拷贝');
    return false;
  }
  await mkdir(outDir, { recursive: true });
  const files = await readdir(srcDir);
  let count = 0;
  for (const file of files) {
    if (!file.endsWith('.js')) continue;
    await copyFile(path.join(srcDir, file), path.join(outDir, file));
    count += 1;
  }
  const license = path.join(root, 'node_modules', 'three', 'LICENSE');
  try {
    await copyFile(license, path.join(outDir, 'LICENSE'));
  } catch {
    /* ignore */
  }
  console.log(`[vendor] three.js 运行时已就绪（${count} 个文件）`);
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  await vendorThree(root);
}
