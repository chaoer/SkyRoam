/* ============================================================
   程序化材质：所有贴图由 Canvas 生成，离线可用
   ============================================================ */
(function () {
  const HW = (window.HW = window.HW || {});

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function canvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  }

  function tex(cv, repX, repY, srgb) {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repX || repY) t.repeat.set(repX || 1, repY || 1);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = HW.aniso || 4;
    return t;
  }

  // 玻璃幕墙：一块贴图 = 16m 宽 × 4.2m 一层
  function facadeCanvas(seed) {
    const R = rng(seed);
    return canvas(1024, 269, (g, W, H) => {
      const bays = 10, bw = W / bays;
      // 底色
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#2b3742');
      grad.addColorStop(0.55, '#202932');
      grad.addColorStop(1, '#161d24');
      g.fillStyle = grad; g.fillRect(0, 0, W, H);

      for (let i = 0; i < bays; i++) {
        const x = i * bw;
        // 每开间的玻璃色差
        const v = R();
        const c = 24 + v * 16;
        g.fillStyle = `rgb(${Math.round(c + 4)},${Math.round(c + 9)},${Math.round(c + 15)})`;
        g.fillRect(x + 5, 44, bw - 10, H - 52);
        // 斜向反光
        if (R() < 0.55) {
          const gr = g.createLinearGradient(x, H, x + bw, 40);
          gr.addColorStop(0, 'rgba(150,180,205,0)');
          gr.addColorStop(0.5, `rgba(160,190,215,${0.05 + R() * 0.12})`);
          gr.addColorStop(1, 'rgba(150,180,205,0)');
          g.fillStyle = gr; g.fillRect(x + 5, 44, bw - 10, H - 52);
        }
        // 百叶 / 内遮阳
        if (R() < 0.28) {
          const bh = 40 + R() * 120;
          g.fillStyle = 'rgba(190,186,176,.5)';
          g.fillRect(x + 8, H - bh, bw - 16, bh - 6);
          g.fillStyle = 'rgba(60,62,60,.25)';
          for (let yy = H - bh; yy < H; yy += 5) g.fillRect(x + 8, yy, bw - 16, 1);
        }
        // 竖梃
        g.fillStyle = 'rgba(10,14,18,.92)';
        g.fillRect(x, 0, 5, H);
        g.fillStyle = 'rgba(20,26,32,.6)';
        g.fillRect(x + bw / 2, 44, 2, H - 52);
      }
      // 层间白色板带（顶部 0.62m）
      const band = Math.round(H * 0.148);
      g.fillStyle = '#b6afa2'; g.fillRect(0, 0, W, band);
      const bg2 = g.createLinearGradient(0, 0, 0, band);
      bg2.addColorStop(0, 'rgba(255,255,255,.28)');
      bg2.addColorStop(1, 'rgba(120,110,95,.18)');
      g.fillStyle = bg2; g.fillRect(0, 0, W, band);
      // 板带下的阴影
      const sh = g.createLinearGradient(0, band, 0, band + 26);
      sh.addColorStop(0, 'rgba(0,0,0,.55)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.fillRect(0, band, W, 26);
      // 板带上的伸缩缝
      g.fillStyle = 'rgba(90,84,74,.35)';
      for (let i = 0; i <= bays; i++) g.fillRect(i * bw, 0, 1, band);
    });
  }

  function facadeEmissiveCanvas(seed) {
    const R = rng(seed + 77);
    return canvas(1024, 269, (g, W, H) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      const bays = 10, bw = W / bays;
      for (let i = 0; i < bays; i++) {
        if (R() > 0.34) continue;
        const x = i * bw + 6, w = bw - 12;
        const y0 = 48 + R() * 60, h = H - y0 - 8;
        const warm = R() < 0.78;
        const col = warm ? [255, 205, 140] : [205, 222, 235];
        const gr = g.createLinearGradient(0, y0, 0, y0 + h);
        const a = 0.55 + R() * 0.45;
        gr.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
        gr.addColorStop(1, `rgba(${col[0] - 20},${col[1] - 30},${col[2] - 40},${a * 0.6})`);
        g.fillStyle = gr; g.fillRect(x, y0, w, h);
        if (R() < 0.35) { // 局部暗层
          g.fillStyle = 'rgba(0,0,0,.55)';
          g.fillRect(x, y0 + h * (0.3 + R() * 0.4), w, h);
        }
      }
    });
  }

  // 首层通高玻璃：8m × 4.2m
  function storefrontCanvas() {
    const R = rng(912);
    return canvas(512, 256, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#2c3a43');
      gr.addColorStop(0.6, '#22303a');
      gr.addColorStop(1, '#16212a');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      // 室内暖光
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(255,214,160,${0.06 + R() * 0.1})`;
        g.fillRect(i * 85 + 10, 40 + R() * 90, 55 + R() * 20, 150);
      }
      // 竖梃 1.6m
      g.fillStyle = 'rgba(8,12,16,.95)';
      for (let i = 0; i <= 5; i++) g.fillRect(i * 102, 0, 6, H);
      g.fillStyle = 'rgba(255,255,255,.05)';
      for (let i = 0; i < 5; i++) g.fillRect(i * 102 + 6, 0, 2, H);
      // 反光
      const rf = g.createLinearGradient(0, H, W, 0);
      rf.addColorStop(0, 'rgba(170,200,220,0)');
      rf.addColorStop(0.45, 'rgba(170,200,220,.10)');
      rf.addColorStop(0.6, 'rgba(170,200,220,.03)');
      rf.addColorStop(1, 'rgba(170,200,220,0)');
      g.fillStyle = rf; g.fillRect(0, 0, W, H);
    });
  }

  function roofCanvas() {
    const R = rng(31);
    return canvas(512, 512, (g, W, H) => {
      g.fillStyle = '#b7b0a3'; g.fillRect(0, 0, W, H);
      // 屋面砂粒
      for (let i = 0; i < 26000; i++) {
        const x = R() * W, y = R() * H, v = 150 + R() * 80;
        g.fillStyle = `rgba(${v},${v - 6},${v - 18},${0.08 + R() * 0.16})`;
        g.fillRect(x, y, 1 + R() * 2, 1 + R() * 2);
      }
      // 分格缝
      g.strokeStyle = 'rgba(90,84,74,.45)'; g.lineWidth = 1.5;
      for (let i = 0; i <= 4; i++) {
        g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, H); g.stroke();
        g.beginPath(); g.moveTo(0, i * 128); g.lineTo(W, i * 128); g.stroke();
      }
      // 水渍
      for (let i = 0; i < 14; i++) {
        g.fillStyle = `rgba(70,66,58,${0.03 + R() * 0.05})`;
        g.beginPath(); g.ellipse(R() * W, R() * H, 20 + R() * 60, 10 + R() * 40, R() * 3, 0, 7); g.fill();
      }
    });
  }

  function asphaltCanvas() {
    const R = rng(55);
    return canvas(256, 256, (g, W, H) => {
      g.fillStyle = '#33383c'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 9000; i++) {
        const v = 40 + R() * 60;
        g.fillStyle = `rgba(${v},${v + 2},${v + 4},${0.15 + R() * 0.3})`;
        g.fillRect(R() * W, R() * H, 1, 1);
      }
      for (let i = 0; i < 30; i++) {
        g.fillStyle = `rgba(20,22,24,${0.05 + R() * 0.08})`;
        g.beginPath(); g.ellipse(R() * W, R() * H, 10 + R() * 40, 6 + R() * 20, R() * 3, 0, 7); g.fill();
      }
    });
  }

  function pavingCanvas(warm) {
    const R = rng(warm ? 77 : 88);
    return canvas(512, 512, (g, W, H) => {
      g.fillStyle = warm ? '#cdc5b6' : '#c7c5be'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 18000; i++) {
        const v = warm ? 165 + R() * 60 : 165 + R() * 55;
        g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.1 + R() * 0.2})`;
        g.fillRect(R() * W, R() * H, 1.5, 1.5);
      }
      g.strokeStyle = 'rgba(90,85,76,.30)'; g.lineWidth = 1.2;
      const step = 64; // 1m @ repeat 4m
      for (let i = 0; i <= W; i += step) {
        g.beginPath(); g.moveTo(i + .5, 0); g.lineTo(i + .5, H); g.stroke();
        g.beginPath(); g.moveTo(0, i + .5); g.lineTo(W, i + .5); g.stroke();
      }
    });
  }

  function grassCanvas() {
    const R = rng(202);
    return canvas(512, 512, (g, W, H) => {
      g.fillStyle = '#3a5028'; g.fillRect(0, 0, W, H);
      // 大块色斑
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(${36 + R() * 40},${60 + R() * 46},${26 + R() * 30},${0.2 + R() * 0.24})`;
        g.beginPath(); g.ellipse(R() * W, R() * H, 30 + R() * 110, 20 + R() * 70, R() * 3, 0, 7); g.fill();
      }
      // 草叶颗粒
      for (let i = 0; i < 42000; i++) {
        const r = 36 + R() * 48, gg = 60 + R() * 58, b = 24 + R() * 36;
        g.fillStyle = `rgba(${r},${gg},${b},${0.16 + R() * 0.4})`;
        g.fillRect(R() * W, R() * H, 1 + R() * 1.6, 1 + R() * 3.0);
      }
    });
  }

  function waterNormalCanvas() {
    const S = 256;
    const R = rng(7);
    // 周期性正弦叠加生成高度场 → 法线
    const waves = [];
    for (let i = 0; i < 9; i++) {
      waves.push({ fx: 1 + Math.floor(R() * 5), fy: 1 + Math.floor(R() * 5), p: R() * 6.283, a: 0.35 + R() * 0.6 });
    }
    const height = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let h = 0;
      for (const w of waves) {
        h += w.a * Math.sin((x / S) * Math.PI * 2 * w.fx + w.p + Math.cos((y / S) * Math.PI * 2 * w.fy) * 0.7);
      }
      height[y * S + x] = h;
    }
    const cv = canvas(S, S, (g) => {
      const img = g.createImageData(S, S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const hL = height[y * S + ((x - 1 + S) % S)], hR = height[y * S + ((x + 1) % S)];
        const hD = height[((y - 1 + S) % S) * S + x], hU = height[((y + 1) % S) * S + x];
        const nx = (hL - hR) * 1.6, ny = (hD - hU) * 1.6, nz = 1;
        const len = Math.hypot(nx, ny, nz);
        const i = (y * S + x) * 4;
        img.data[i] = (nx / len * 0.5 + 0.5) * 255;
        img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
        img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    });
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function cloudCanvas() {
    const R = rng(404);
    return canvas(1024, 512, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      // 柔和的云团
      for (let i = 0; i < 90; i++) {
        const x = R() * W, y = H * (0.18 + R() * 0.55), r = 30 + R() * 120;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const a = 0.05 + R() * 0.13;
        gr.addColorStop(0, `rgba(255,255,255,${a})`);
        gr.addColorStop(0.6, `rgba(255,255,255,${a * 0.4})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.5, 0, 0, 7); g.fill();
      }
    });
  }

  function ctxWindowCanvas(warm) {
    const R = rng(warm ? 612 : 613);
    return canvas(512, 512, (g, W, H) => {
      g.fillStyle = warm ? '#ded9cd' : '#d6d6d2'; g.fillRect(0, 0, W, H);
      // 每张图代表 6 层，窗带略有明暗
      const floors = 6, fh = H / floors;
      for (let f = 0; f < floors; f++) {
        const y = f * fh + fh * 0.26;
        const h = fh * 0.46;
        g.fillStyle = `rgba(${52 + R() * 26},${64 + R() * 26},${72 + R() * 28},0.9)`;
        g.fillRect(0, y, W, h);
        for (let x = 0; x < W; x += 26) {
          g.fillStyle = 'rgba(200,204,205,.16)';
          g.fillRect(x, y, 2, h);
        }
        g.fillStyle = 'rgba(255,255,255,.10)';
        g.fillRect(0, y + h, W, 3);
      }
      for (let i = 0; i < 4000; i++) {
        const v = 170 + R() * 50;
        g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.04 + R() * 0.08})`;
        g.fillRect(R() * W, R() * H, 2, 2);
      }
    });
  }

  function glowCanvas() {
    return canvas(128, 128, (g, W, H) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
      gr.addColorStop(0, 'rgba(255,214,150,.95)');
      gr.addColorStop(0.35, 'rgba(255,196,120,.35)');
      gr.addColorStop(1, 'rgba(255,180,90,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    });
  }

  function signCanvas() {
    return canvas(1024, 256, (g, W, H) => {
      g.fillStyle = '#ece7de'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#b7341f';
      g.fillRect(70, 74, 44, 44);
      g.fillRect(70, 126, 44, 44);
      g.fillStyle = 'rgba(183,52,31,.85)'; g.fillRect(70, 118, 44, 4);
      g.fillStyle = '#2a2f35';
      g.font = '600 92px "PingFang SC","Microsoft YaHei",sans-serif';
      g.textBaseline = 'middle';
      g.fillText('华为武汉基地', 168, 116);
      g.fillStyle = '#7a7f85';
      g.font = '400 30px "Helvetica Neue",Arial,sans-serif';
      g.fillText('HUAWEI  WUHAN', 172, 205);
    });
  }

  function hedgeCanvas() {
    const R = rng(12);
    return canvas(256, 128, (g, W, H) => {
      g.fillStyle = '#2f4a2a'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 6000; i++) {
        const v = 40 + R() * 55;
        g.fillStyle = `rgba(${v * 0.7},${v + 25},${v * 0.6},${0.25 + R() * 0.4})`;
        g.beginPath(); g.arc(R() * W, R() * H, 1 + R() * 2.4, 0, 7); g.fill();
      }
    });
  }

  HW.makeTextures = function (aniso) {
    HW.aniso = aniso;
    const facades = [0, 1, 2].map(i => ({
      map: tex(facadeCanvas(100 + i * 13), 1 / 16, 1 / 4.2, true),
      emissive: tex(facadeEmissiveCanvas(200 + i * 17), 1 / 16, 1 / 4.2, true),
    }));
    const t = {
      facades,
      storefront: tex(storefrontCanvas(), 1 / 8, 1 / 4.2, true),
      storefrontEm: null,
      roof: tex(roofCanvas(), 1 / 8, 1 / 8, true),
      asphalt: tex(asphaltCanvas(), 1 / 12, 1 / 12, true),
      paving: tex(pavingCanvas(false), 1 / 4, 1 / 4, true),
      pavingWarm: tex(pavingCanvas(true), 1 / 4, 1 / 4, true),
      grass: tex(grassCanvas(), 1 / 10, 1 / 10, true),
      waterN: waterNormalCanvas(),
      cloud: tex(cloudCanvas(), 1, 1, false),
      glow: tex(glowCanvas(), 1, 1, false),
      sign: tex(signCanvas(), 1, 1, true),
      hedge: tex(hedgeCanvas(), 1 / 6, 1 / 2, true),
      ctx: tex(ctxWindowCanvas(true), 1, 1, true),
      ctx2: tex(ctxWindowCanvas(false), 1, 1, true),
    };
    t.grass.repeat.set(1 / 10, 1 / 10);
    return t;
  };
})();
