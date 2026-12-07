import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainModule, projectRoot, rootFromImportMeta } from './paths.mjs';

describe('rootFromImportMeta', () => {
  it('解码包含中文与空格的模块 URL', () => {
    const dir = path.join(os.tmpdir(), '中文 路径测试', 'SkyRoam', 'scripts');
    const url = pathToFileURL(path.join(dir, 'build-manifest.mjs')).href;
    expect(rootFromImportMeta(url)).toBe(path.resolve(dir, '..'));
  });

  it('百分号编码的 URL 不会把根目录解析到错误位置', () => {
    const dir = path.join(os.tmpdir(), '中文路径测试', 'SkyRoam', 'scripts');
    const url = pathToFileURL(path.join(dir, 'build-manifest.mjs')).href;
    expect(url).not.toBe(`file://${path.join(dir, 'build-manifest.mjs')}`);
    expect(rootFromImportMeta(url)).not.toContain('%');
  });

  it('projectRoot 指向仓库根目录', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(projectRoot).toBe(path.resolve(here, '..'));
  });
});

describe('isMainModule', () => {
  it('入口路径与被执行模块一致时返回 true', () => {
    expect(isMainModule(import.meta.url, fileURLToPath(import.meta.url))).toBe(true);
  });

  it('入口是其它文件时返回 false', () => {
    expect(isMainModule(import.meta.url, path.join(os.tmpdir(), 'other.mjs'))).toBe(false);
  });

  it('没有入口参数时返回 false', () => {
    expect(isMainModule(import.meta.url, undefined)).toBe(false);
  });

  it('中文目录下作为入口执行时判定为 main', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), '中文入口-'));
    const helper = pathToFileURL(path.join(projectRoot, 'scripts', 'paths.mjs')).href;
    const file = path.join(dir, '入口.mjs');
    fs.writeFileSync(
      file,
      `import { isMainModule } from ${JSON.stringify(helper)};\n` +
        `console.log(isMainModule(import.meta.url) ? 'MAIN' : 'NOT_MAIN');\n`,
    );
    const res = spawnSync(process.execPath, [file], { encoding: 'utf8' });
    fs.rmSync(dir, { recursive: true, force: true });
    expect(res.status).toBe(0);
    expect(res.stdout.trim()).toBe('MAIN');
  });

  it('经中文路径符号链接执行入口脚本仍能定位项目', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), '中文路径-'));
    const link = path.join(base, '项目');
    try {
      fs.symlinkSync(projectRoot, link, 'dir');
    } catch {
      // Windows 未开启开发者模式时创建符号链接会失败，跳过该用例。
      fs.rmSync(base, { recursive: true, force: true });
      return;
    }
    const res = spawnSync(
      process.execPath,
      [path.join(link, 'scripts', 'validate-scenes.mjs')],
      { encoding: 'utf8' },
    );
    fs.rmSync(base, { recursive: true, force: true });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('[validate]');
  });
});
