/* 场地小品（由标注备注逐条整理，坐标为世界米） */
window.HW_PROPS = [
  // 1 环岛 + 中央花坛大树
  { type: 'roundabout', x: 53.0, z: 118.6, r: 8.2 },
  // 2 / 10 / 21 / 23 车行道闸机（双侧杆）
  { type: 'gate', x: 52.6, z: 138.5 },
  { type: 'gate', x: 51.7, z: 207.2 },
  { type: 'gate', x: -198.0, z: -110.6 },
  { type: 'gate', x: 163.4, z: -270.4 },
  { type: 'gate', x: -136.5, z: -320.2 },
  // 5 / 6 其它闸机
  { type: 'gate', x: -60.1, z: 346.5 },
  { type: 'gate', x: 235.5, z: 361.1 },
  // 3 华为石
  { type: 'stone', x: 60.4, z: 156.0, text: '华为' },
  // 7 花坛（灌木）
  { type: 'planter', x: 52.1, z: 260.8, r: 4.6, shrubs: true },
  // 20 / 28 圆形花坛 + 大树
  { type: 'planter', x: 22.9, z: -15.8, r: 3.4, tree: true },
  { type: 'planter', x: -33.0, z: -161.5, r: 3.1, tree: true },
  // 8 / 9 / 14 / 16-19 / 30 树木与灌木
  { type: 'trees', x: 14.1, z: 267.2, n: 4 },
  { type: 'trees', x: 9.8, z: 285.8, n: 4 },
  { type: 'trees', x: -59.7, z: 110.9, n: 4 },
  { type: 'trees', x: 3.9, z: 32.6, n: 2 },
  { type: 'trees', x: 11.3, z: 21.9, n: 5, shrubs: true },
  { type: 'trees', x: -13.0, z: 29.5, n: 5, shrubs: true },
  { type: 'trees', x: -8.7, z: 40.6, n: 3 },
  { type: 'trees', x: -128.1, z: -295.5, n: 6 },
  // 11 南北向 10 个充电桩
  { type: 'chargers', x: 231.2, z: 279.5, n: 10, axis: 'x' },
  // 12 6 个停车位 + 6 个鸿蒙智行充电桩
  { type: 'parkingChargers', x: -27.2, z: 142.3, n: 6, brand: 'harmony', axis: 'x' },
  // 13 座椅 + 顶棚
  { type: 'benchCanopy', x: -32.9, z: 98.7 },
  // 15 湖面监控 + 语音提示
  { type: 'cameraWarning', x: 25.8, z: 60.6, text: '请远离水体，小心溺水' },
  // 24 行人通道闸机
  { type: 'pedGates', x: 227.3, z: -65.9, n: 4 },
  // 25-27 观鱼台（西侧台阶）+ 沙滩伞与椅子
  { type: 'platform', x: 56.5, z: -70.5, w: 10, d: 7, umbrellas: 3 },
  // 29 A5 角部健身房（大落地窗）
  { type: 'gym', x: -53.3, z: -187.9 },
  // 31 木质小风车
  { type: 'windmill', x: -37.7, z: -214.9 },
];
