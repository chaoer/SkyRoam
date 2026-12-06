/* ============================================================
   地形配置（可自行微调）：
   waterLevel  水面高程（m），越低水体越下沉
   bankWidth   岸坡水平宽度（m），越大过渡越缓
   basinDepth  水底相对水面的下挖深度（m）
   mounds      土丘 [{x,z,r,h}]（h 为抬高高度）
   basins      洼地 [{x,z,r,depth}]
   ============================================================ */
window.HW_TERRAIN = {
  waterLevel: -1.35,
  bankWidth: 9,
  basinDepth: 0.45,
  mounds: [],
  basins: [],
};
