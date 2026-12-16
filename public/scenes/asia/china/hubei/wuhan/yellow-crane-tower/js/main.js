






/* ================================================================== *
 *  景点数据
 * ================================================================== */
const POIS = [
  {
    id: 'tower', name: '黄鹤楼', en: 'Yellow Crane Tower', cat: 'west', x: 0, z: 0, y: 112,
    cam: [-86, 92, 66], look: [0, 76, 0],
    desc: '始建于三国吴黄武二年（223年），孙权在黄鹄矶筑夏口城时于城头建此军事瞭望楼。千年之间屡毁屡建，现楼于1985年落成，以清同治楼为蓝本，由建筑师向欣然主持设计。楼高51.4米，外观五层、内实九层，攒尖顶、葫芦宝顶，覆黄色琉璃瓦，共有60个翘角、72根圆柱，享有“天下江山第一楼”之誉。',
    facts: [
      '江南三大名楼之一，与岳阳楼、滕王阁齐名',
      '崔颢一首《黄鹤楼》令此楼名满天下，李白登楼叹“眼前有景道不得”',
      '顶层四面分悬“黄鹤楼”“楚天极目”“南维高拱”“北斗平临”匾额',
      '一层大厅有大型壁画《白云黄鹤》，取“白云千载空悠悠”之意',
    ],
  },
  {
    id: 'tower-top', name: '主楼顶层回廊', en: 'Top Gallery', cat: 'west', x: -11, z: 0, y: 104,
    cam: [-12.6, 100.8, 0.5], look: [-420, 66, -120],
    desc: '登临主楼第五层外廊，凭栏西望：长江自西南而来，武汉长江大桥横跨江面，对岸龟山与电视塔历历在目。五层外廊四面相通，是俯瞰武汉三镇的最佳位置，也是“极目楚天舒”的所在。',
    facts: ['顶层四面匾额分别为“黄鹤楼”“楚天极目”“南维高拱”“北斗平临”', '外廊设木栏杆，可环行一周'],
  },
  {
    id: 'stupa', name: '胜像宝塔', en: 'Shengxiang Stupa', cat: 'west', x: -132, z: 34, y: 50,
    cam: [-158, 52, 62], look: [-132, 46, 34],
    desc: '元代至正三年（1343年）所建，白石砌筑，高9.36米，是武汉现存年代最早的地上建筑之一。原立于黄鹄矶头，1957年因修建长江大桥迁至蛇山西部。塔身洁白，俗称“白塔”，覆钵式塔身上承“十三天”，是典型的元代喇嘛塔形制。',
    facts: ['塔刹“十三天”象征佛教十三重天', '1957年整体迁建，保留了元代原貌'],
  },
  {
    id: 'archway', name: '三楚一楼牌坊', en: 'Sanchu Yilou Archway', cat: 'west', x: -116, z: 0, y: 52,
    cam: [-148, 52, 28], look: [-116, 46, 0],
    desc: '西门内的四柱三间牌坊，正中悬“三楚一楼”匾，意谓此楼冠绝三楚之地。牌坊为重檐歇山式，与主楼、胜像宝塔共同构成西入口的礼仪轴线，游人穿坊而过，主楼便豁然立于眼前。',
    facts: ['“三楚”泛指长江中游楚地', '牌坊与主楼、胜像宝塔同在一条东西轴线上'],
  },
  {
    id: 'plaza', name: '黄鹤归来铜雕', en: 'Return of the Yellow Crane', cat: 'west', x: -52, z: 0, y: 61,
    cam: [-76, 64, 26], look: [-52, 59, 0],
    desc: '主楼前圆形水池中的青铜雕塑，取“黄鹤归来”之意：龟蛇相盘为座，双鹤昂首立于其上，呼应“龟蛇锁大江”的江城形胜。铜雕与两侧的揽虹亭、瞰川亭一同构成主楼前广场的视觉中心。',
    facts: ['“昔人已乘黄鹤去”，黄鹤归来是江城人最钟爱的意象', '圆池与广场是拍摄主楼全景的最佳机位'],
  },
  {
    id: 'pavilions', name: '揽虹亭 · 瞰川亭', en: 'Two Pavilions', cat: 'west', x: -80, z: 30, y: 63,
    cam: [-104, 64, 4], look: [-80, 59, 22],
    desc: '主楼前广场南北对峙的两座重檐攒尖亭，北曰揽虹，南曰瞰川。亭依山势而建，飞檐相向，如同主楼的两翼。于此回望，可见牌坊、铜雕、主楼层层递进；凭栏西眺，长江与大桥尽收眼底。',
    facts: ['重檐攒尖顶，黄色琉璃瓦', '两亭与主楼呈“品”字形构图'],
  },
  {
    id: 'westgate', name: '西门', en: 'West Gate', cat: 'west', x: -150, z: 8, y: 48,
    cam: [-182, 48, 42], look: [-150, 42, 8],
    desc: '公园的西大门，临解放路与司门口，是游览黄鹤楼的传统入口。进门依次经过胜像宝塔、三楚一楼牌坊，再沿石阶步步登高，主楼在树影间渐渐显露——这条“先抑后扬”的登山轴线，是黄鹤楼景区最经典的游线。',
    facts: ['西门—宝塔—牌坊—主楼构成完整的东西轴线', '门外即武昌老城司门口、户部巷一带'],
  },
  {
    id: 'bell', name: '千禧钟', en: 'Millennium Bell', cat: 'west', x: 52, z: -10, y: 70,
    cam: [76, 72, 22], look: [52, 64, -10],
    desc: '2000年铸造的青铜大钟，重约21吨，悬于主楼东侧山脊的钟亭之中。钟身铸满铭文与纹样，钟声浑厚，寄托着江城人对新千年的祈愿。钟亭四柱重檐，立于蛇山北麓的观景平台上。',
    facts: ['铸于2000年，重约21吨', '钟亭所在山脊可同时望见主楼与长江'],
  },
  {
    id: 'bronze', name: '古铜顶', en: 'Bronze Finial', cat: 'west', x: 92, z: 20, y: 64,
    cam: [112, 66, 42], look: [92, 60, 20],
    desc: '清同治七年（1868年）重建的黄鹤楼，于光绪十年（1884年）毁于大火，唯铜质宝顶幸存。这枚葫芦形铜顶是那场大火的唯一遗物，也是黄鹤楼“屡毁屡建”历史的见证，今置于石座之上供人凭吊。',
    facts: ['同治楼仅存此铜顶', '铜顶形制即今日主楼葫芦宝顶的原型'],
  },
  {
    id: 'gebi', name: '搁笔亭', en: 'Gebi Pavilion', cat: 'south', x: 118, z: 34, y: 63,
    cam: [140, 64, 52], look: [118, 59, 34],
    desc: '相传李白登黄鹤楼，正欲题诗，忽见崔颢《黄鹤楼》已题于壁上，叹道“眼前有景道不得，崔颢题诗在上头”，遂搁笔而去。后人在此建亭，名“搁笔亭”，成为中国文学史上最著名的一次“认输”。',
    facts: ['亭名取自“搁笔”典故', '崔颢诗被严羽《沧浪诗话》推为“唐人七律第一”'],
  },
  {
    id: 'poem', name: '崔颢题诗图', en: 'Cui Hao Poem Wall', cat: 'south', x: 76, z: 22, y: 63,
    cam: [96, 64, 40], look: [76, 58, 22],
    desc: '大型诗碑照壁，镌刻唐代崔颢《黄鹤楼》全诗：“昔人已乘黄鹤去，此地空余黄鹤楼。黄鹤一去不复返，白云千载空悠悠。晴川历历汉阳树，芳草萋萋鹦鹉洲。日暮乡关何处是？烟波江上使人愁。”',
    facts: ['“晴川历历汉阳树”中的晴川，即对岸龟山东麓的晴川阁', '此诗使黄鹤楼成为历代文人登临题咏之地'],
  },
  {
    id: 'goose', name: '鹅池', en: 'Goose Pond', cat: 'south', x: 196, z: 120, y: 47,
    cam: [216, 54, 144], look: [196, 48, 120],
    desc: '一泓山间小池，池畔白石嶙峋，白鹅浮水。相传书圣王羲之曾在黄鹤楼下观鹅，从鹅颈转侧之间悟得笔法，后世遂凿池纪念。池边曲桥卧波，与九九归鹤图浮雕、诗碑廊相邻，是南麓最幽静的一段。',
    facts: ['“观鹅悟笔”是书法史上的著名传说', '池畔石岸以黄石叠成，取自然山水之意'],
  },
  {
    id: 'stele', name: '诗碑廊', en: 'Stele Corridor', cat: 'south', x: 152, z: 116, y: 47,
    cam: [168, 54, 140], look: [152, 48, 116],
    desc: '沿山而建的长廊，陈列历代文人咏黄鹤楼的诗碑。楷、行、隶、篆各体兼备，其中不乏名家的手迹摹刻。廊下石阶通向南门，游人可一边读诗，一边看山。',
    facts: ['诗碑内容自唐宋迄于近现代', '廊体为仿古木构，与山势平行展开'],
  },
  {
    id: 'luomei', name: '落梅轩', en: 'Luomei Hall', cat: 'south', x: 256, z: 96, y: 53,
    cam: [276, 60, 128], look: [256, 53, 96],
    desc: '取李白“黄鹤楼中吹玉笛，江城五月落梅花”诗意而名。庭院由正厅与两翼厢房围合，飞檐相接。轩内常年上演编钟乐舞《鹤舞楚天》，钟磬与丝竹相和，是景区里最有楚风的一处所在。',
    facts: ['“江城”之名亦与李白这首诗相关', '编钟乐舞以曾侯乙编钟的楚乐为底色'],
  },
  {
    id: 'baiyun', name: '白云阁', en: 'White Cloud Pavilion', cat: 'east', x: 252, z: -42, y: 80,
    cam: [214, 84, 10], look: [252, 68, -42],
    desc: '位于蛇山高观山，与主楼东西相望，是公园东区的制高点。阁高三层，重檐叠翠，取“白云千载空悠悠”之意。登阁四望，西见黄鹤楼主楼，北见长江如带，南面武昌城郭尽在脚下。',
    facts: ['白云阁与黄鹤楼主楼构成东西对景', '高观山为蛇山的主峰之一'],
  },
  {
    id: 'yuefei', name: '岳飞铜像', en: 'Yue Fei Statue', cat: 'east', x: 306, z: -6, y: 68,
    cam: [332, 72, 32], look: [306, 66, -6],
    desc: '岳飞曾在鄂州（今武昌）屯兵驻守近十年，以此为基地北伐。蛇山东麓建有岳飞广场与岳飞功德坊，铜像高约八米，岳飞按剑而立，披风北指，目光越过长江望向中原。',
    facts: ['岳飞于绍兴年间驻军鄂州，武昌有其大量遗迹', '“还我河山”是岳飞祠庙最常见的题字'],
  },
  {
    id: 'nanlou', name: '南楼', en: 'South Tower', cat: 'east', x: 178, z: 26, y: 66,
    cam: [200, 68, 54], look: [178, 60, 26],
    desc: '南楼是蛇山上的古楼之一，与黄鹤楼相邻，宋代即为文人宴集、观江览月之地。今楼为公园重建的仿古楼阁，两层重檐，四面回廊，楼下遍植樟树与桂花。',
    facts: ['南楼与黄鹤楼同为武昌古代名楼', '登楼可望蛇山东西两端的楼阁对景'],
  },
  {
    id: 'mao', name: '毛泽东词亭', en: 'Mao Zedong Poem Pavilion', cat: 'east', x: 150, z: -12, y: 66,
    cam: [168, 66, 16], look: [150, 60, -12],
    desc: '亭内立碑，刻毛泽东1927年春登黄鹤楼所作的《菩萨蛮·黄鹤楼》：“茫茫九派流中国，沉沉一线穿南北。烟雨莽苍苍，龟蛇锁大江。黄鹤知何去？剩有游人处。把酒酹滔滔，心潮逐浪高。”',
    facts: ['“龟蛇锁大江”写尽武汉两山夹江的形胜', '词作于大革命低潮之际，气象沉郁'],
  },
  {
    id: 'southgate', name: '南门', en: 'South Gate', cat: 'south', x: 118, z: 172, y: 32,
    cam: [96, 40, 204], look: [118, 32, 172],
    desc: '临武珞路的公园南大门，是自武昌城区登山的另一条主入口。进南门即见鹅池、诗碑廊，山径盘旋而上，穿过紫薇苑与落梅轩，可一路走到主楼。',
    facts: ['南门一线以水景与碑刻见长', '门外即武珞路与首义广场'],
  },
  {
    id: 'eastgate', name: '东门', en: 'East Gate', cat: 'east', x: 450, z: 62, y: 62,
    cam: [408, 62, 104], look: [450, 55, 62],
    desc: '公园东大门，紧邻首义广场与辛亥革命博物馆。进门经岳飞广场、四季牌坊，沿山脊西行可至白云阁与主楼，是东区人文游线的起点。',
    facts: ['东门与首义广场、红楼相距不远', '“四季牌坊”以春夏秋冬四景题刻'],
  },
  {
    id: 'rockgate', name: '洞天别境', en: 'Rock Gate Garden', cat: 'west', x: -120, z: 118, y: 55,
    cam: [-142, 60, 142], look: [-120, 54, 118],
    desc: '以月洞门、太湖石与竹丛构成的小型园林，取“洞天福地”之意。圆门如月，石峰玲珑，竹影摇曳，是西麓一处清幽的园中园，也是游人歇脚纳凉之所。',
    facts: ['月洞门是中国园林“框景”手法的典型', '太湖石以“瘦、皱、漏、透”为美'],
  },
  {
    id: 'ziwei', name: '紫薇苑', en: 'Crape Myrtle Garden', cat: 'south', x: 330, z: 72, y: 55,
    cam: [322, 60, 102], look: [330, 54, 72],
    desc: '以紫薇为主题的专类园。紫薇夏日开花，花期可逾百日，故又名“百日红”。园内紫薇成丛，间以石径、小亭，是南山东段最斑斓的一角。',
    facts: ['紫薇又称“痒痒树”，轻挠树干枝叶会微颤', '紫薇是武汉常见的行道树与庭院树'],
  },
  {
    id: 'bridge', name: '武汉长江大桥', en: 'Wuhan Yangtze River Bridge', cat: 'river', x: -360, z: -120, y: 34,
    cam: [-330, 40, 55], look: [-500, 30, -140],
    desc: '1957年10月通车，全长1670米，是长江上第一座公路、铁路两用桥，被称为“万里长江第一桥”。桥体为钢桁架结构，上层公路、下层铁路，八墩九孔横跨江面。毛泽东“一桥飞架南北，天堑变通途”即咏此桥。',
    facts: ['正桥为钢桁架，八墩九孔', '大桥将京汉、粤汉铁路连为一体，京广线由此贯通'],
  },
  {
    id: 'guishan', name: '龟山电视塔', en: 'Tortoise Hill TV Tower', cat: 'river', x: -640, z: -280, y: 96,
    cam: [-430, 80, -90], look: [-880, 110, -320],
    desc: '汉阳龟山与武昌蛇山夹江对峙，古称“龟蛇锁大江”。龟山电视塔1986年建成，塔高220余米，是武汉的城市地标。从黄鹤楼西望，长江、大桥、龟山与电视塔构成一幅完整的江城长卷。',
    facts: ['龟山电视塔曾是亚洲最高的电视塔之一', '“龟蛇锁大江”即指龟山与蛇山夹束长江的形胜'],
  },
  {
    id: 'river', name: '蛇山与长江', en: 'Snake Hill & Yangtze', cat: 'river', x: -200, z: 40, y: 80,
    cam: [-240, 120, 150], look: [-120, 50, -80],
    desc: '蛇山又名黄鹄山，东西绵延约1.8公里，横卧武昌城中；对岸汉阳龟山，两山夹江，形如龟蛇。黄鹤楼踞蛇山西端黄鹄矶，临江而建，登楼可俯瞰长江、大桥与武汉三镇。',
    facts: ['蛇山旧称黄鹄山，黄鹤楼因之得名', '长江武汉段江面宽约1.2公里'],
  },
];

const CATS = [
  { id: 'all', name: '全部' },
  { id: 'west', name: '西区' },
  { id: 'south', name: '南区' },
  { id: 'east', name: '东区' },
  { id: 'river', name: '江景' },
];

/* 时辰预设 */
const TIMES = {
  dawn: {
    az: 1.45, el: 0.12,
    top: 0x496f9e, mid: 0xa9bfd0, horizon: 0xf2c9a6, sun: 0xffd6ae, fog: 0xd8c9bd,
    night: 0.02, sunInt: 1.6, hemi: 1.0, exposure: 1.04,
  },
  day: {
    az: 2.35, el: 0.78,
    top: 0x3d7bc2, mid: 0x8fc2e2, horizon: 0xdceef2, sun: 0xfff4d6, fog: 0xcfe2ea,
    night: 0, sunInt: 3.05, hemi: 1.05, exposure: 1.0,
  },
  dusk: {
    az: 4.55, el: 0.075,
    top: 0x40406e, mid: 0xb0705f, horizon: 0xf2a85e, sun: 0xffab5e, fog: 0xd29a7e,
    night: 0.28, sunInt: 2.15, hemi: 0.8, exposure: 1.06,
  },
  night: {
    az: 3.4, el: 0.5,
    top: 0x081027, mid: 0x122544, horizon: 0x2b3f60, sun: 0xb9ccff, fog: 0x1a2740,
    night: 1, sunInt: 0.42, hemi: 0.5, exposure: 1.15,
  },
};

function dirFromAzEl(az, el) {
  return new THREE.Vector3(
    Math.cos(el) * Math.cos(az),
    Math.sin(el),
    Math.cos(el) * Math.sin(az)
  ).normalize();
}

/* ================================================================== *
 *  应用主体
 * ================================================================== */
class App {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xcfe2ea, 520, 3000);

    this.camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.6, 6000);
    this.camera.position.set(120, 88, 120);

    this.clock = new THREE.Clock();
    this.timeKey = 'dusk';
    this.mode = 'orbit';
    this.poi = null;
    this.flying = false;
    this.tourIdx = 0;
    this.tourPlaying = false;
    this.tourTimer = 0;
    this.labelsOn = true;
    this.labelEls = [];

    this._initLights();
    this._initControls();
    this._bindUI();
    addEventListener('resize', () => this._onResize());
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xbfe0ff, 0x5d4a33, 1.2);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
    this.sun.position.set(-160, 260, 180);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -145; sc.right = 145; sc.top = 190; sc.bottom = -30; sc.near = 20; sc.far = 760;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.7;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.sun.target.position.set(0, 60, 0);

    this.fill = new THREE.DirectionalLight(0x93b8ff, 0.55);
    this.fill.position.set(160, 120, -160);
    this.scene.add(this.fill);

    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: 0xdfe8ff, transparent: true, opacity: 0, depthWrite: false, fog: false,
    }));
    this.moon.scale.set(90, 90, 1);
    this.scene.add(this.moon);
  }

  _initControls() {
    this.orbit = new Orbit(this.camera, this.canvas);
    this.orbit.target.set(0, 72, 0);
    this.orbit.spherical.set(170, Math.PI * 0.47, Math.PI * 0.25);
    this.orbit.apply();
    this.flyer = new Flyer();

    this.walk = {
      active: false, yaw: 0, pitch: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      keys: new Set(), jump: 0, locked: false, savedCam: null, savedTarget: null,
    };
  }

  /* ---------------- 构建 ---------------- */
  async build() {
    const status = document.getElementById('loader-status');
    const fill = document.getElementById('loader-fill');
    const step = async (pct, text) => {
      fill.style.width = pct + '%';
      status.textContent = text;
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
    };
    try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}

    await step(8, '正在铺陈蛇山地形…');
    this.world = buildWorld(this.scene);

    await step(26, '正在起造黄鹤楼主楼…');
    this.tower = buildTower();
    this.tower.position.set(0, 59.6, 0);
    this.scene.add(this.tower);
    this.towerTop = 59.6 + (this.tower.userData.height || 53);

    await step(46, '正在营建楼阁亭台…');
    this.park = collapseGroup(buildPark());
    this.scene.add(this.park);

    await step(58, '正在铺设山径与广场…');
    this.paths = buildPaths();
    this.scene.add(this.paths);
    this.plaza = collapseGroup(buildPlaza());
    this.scene.add(this.plaza);
    this.scene.add(collapseGroup(buildPlazaProps()));

    await step(70, '正在种树…');
    this.trees = buildTrees();
    this.scene.add(this.trees);
    this.people = buildPeople();
    this.scene.add(this.people);

    await step(84, '正在放飞黄鹤…');
    this.cranes = buildCranes();
    this.scene.add(this.cranes);
    this.petals = buildPetals();
    this.scene.add(this.petals);
    this.boats = buildBoats();
    this.scene.add(this.boats);

    await step(94, '正在点亮江城…');
    this._collectGlow();
    this._initLabels();
    this._initMinimap();
    this._initUIList();
    this.setTime('dusk', true);

    // 调试参数：?time=dusk&cam=x,y,z,tx,ty,tz
    const q = new URLSearchParams(location.search);
    if (q.get('time')) this.setTime(q.get('time'), true);
    if (q.get('cam')) {
      const a = q.get('cam').split(',').map(Number);
      if (a.length === 6 && a.every((v) => isFinite(v))) {
        this.camera.position.set(a[0], a[1], a[2]);
        this.orbit.target.set(a[3], a[4], a[5]);
        const off = this.camera.position.clone().sub(this.orbit.target);
        const sph = new THREE.Spherical().setFromVector3(off);
        this.orbit.spherical.set(sph.radius, clamp(sph.phi, 0.06, 1.53), sph.theta);
        this.orbit.apply();
      }
    }
    await step(100, '登楼，入画。');
    await new Promise((r) => setTimeout(r, 450));
    document.getElementById('loader').classList.add('done');
    this.ready = true;
    this.clock.start();
    this._loop();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.__yctReady = true;
      window.dispatchEvent(new Event('skyroam:frame'));
    }));
  }

  _collectGlow() {
    this.glowMats = [];
    const seen = new Set();
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || seen.has(m)) continue;
        if (m.emissive && (m.emissiveMap || m.emissive.getHex() !== 0)) {
          seen.add(m); this.glowMats.push(m);
        }
      }
    });
  }

  /* ---------------- 时辰 ---------------- */
  setTime(key, instant = false) {
    const t = TIMES[key];
    if (!t) return;
    this.timeKey = key;
    document.querySelectorAll('#time-group .dock-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.time === key);
    });
    const dir = dirFromAzEl(t.az, t.el);
    this.world.setEnv({
      top: t.top, mid: t.mid, horizon: t.horizon, sunColor: t.sun, fog: t.fog,
      night: t.night, sunDir: dir,
    }, instant);
    this.sunDirTarget = dir;
    this.sunIntTarget = t.sunInt;
    this.hemiTarget = t.hemi;
    this.exposureTarget = t.exposure;
    if (instant) {
      this.sun.intensity = t.sunInt;
      this.hemi.intensity = t.hemi;
      this.renderer.toneMappingExposure = t.exposure;
      this.sun.color.set(t.sun);
      this._applyNight(instant);
    }
  }

  _applyNight(dt = 0.016, instant = false) {
    const k = instant ? 1 : 1 - Math.exp(-2.2 * dt);
    const night = this.world.env.night;
    const t = TIMES[this.timeKey];
    this.sun.intensity += (this.sunIntTarget - this.sun.intensity) * k;
    this.hemi.intensity += (this.hemiTarget - this.hemi.intensity) * k;
    this.renderer.toneMappingExposure += ((this.exposureTarget ?? 1) - this.renderer.toneMappingExposure) * k;
    this.sun.color.lerp(new THREE.Color(t.sun), k);
    this.fill.intensity = 0.55 * (1 - night * 0.6);
    for (const m of this.glowMats) {
      if (m === this.world.city.children[0].userData.emissiveMat) continue;
      m.emissiveIntensity = night * 0.9;
    }
    // 灯笼红光
    this.moon.material.opacity = Math.max(0, night - 0.2);
    this.moon.position.copy(this.camera.position).add(dirFromAzEl(3.4, 0.34).multiplyScalar(2600));
    // 太阳方向
    if (this.sunDirTarget) {
      const p = this.sunDirTarget.clone().multiplyScalar(520);
      this.sun.position.lerp(p, k);
      this.fill.position.set(-p.x, 160, -p.z);
    }
  }

  _onResize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  }

  /* ---------------- 相机飞行 ---------------- */
  flyTo(pos, look, dur = 1.7, done = null) {
    if (this.mode === 'walk') this.exitWalk(true);
    this.flying = true;
    this.orbit.enabled = false;
    const p = new THREE.Vector3(...pos);
    const l = new THREE.Vector3(...look);
    this.flyer.start(this.camera.position, p, this.orbit.target, l, dur, () => {
      this.flying = false;
      this.orbit.enabled = this.mode === 'orbit';
      this.orbit.target.copy(l);
      const off = p.clone().sub(l);
      const sph = new THREE.Spherical().setFromVector3(off);
      this.orbit.spherical.set(sph.radius, clamp(sph.phi, 0.1, 1.53), sph.theta);
      this.orbit.apply();
      if (done) done();
    });
  }

  /* ---------------- 景点 ---------------- */
  selectPOI(id, fly = true) {
    const poi = POIS.find((p) => p.id === id);
    if (!poi) return;
    this.poi = poi;
    document.querySelectorAll('#poi-list li').forEach((li) => li.classList.toggle('active', li.dataset.id === id));
    this._showInfo(poi);
    if (fly) this.flyTo(poi.cam, poi.look, 1.7);
    // 移动端：选中景点后收起抽屉，露出场景与信息卡
    if (innerWidth <= 620) {
      document.getElementById('sidebar').classList.add('collapsed');
      document.getElementById('btn-poi-open').classList.remove('on');
    }
  }

  _showInfo(poi) {
    const info = document.getElementById('info');
    document.getElementById('info-cat').textContent =
      (CATS.find((c) => c.id === poi.cat)?.name || '景区') + ' · ' + (poi.id === 'tower' ? '主楼' : '景点');
    document.getElementById('info-title').textContent = poi.name;
    document.getElementById('info-en').textContent = poi.en;
    document.getElementById('info-text').textContent = poi.desc;
    const ul = document.getElementById('info-facts');
    ul.innerHTML = '';
    for (const f of poi.facts) {
      const li = document.createElement('li');
      li.textContent = f;
      ul.appendChild(li);
    }
    info.classList.add('show');
  }

  /* ---------------- UI ---------------- */
  _bindUI() {
    document.getElementById('info-close').addEventListener('click', () => {
      document.getElementById('info').classList.remove('show');
      document.querySelectorAll('#poi-list li').forEach((li) => li.classList.remove('active'));
    });
    document.getElementById('btn-fly').addEventListener('click', () => {
      if (this.poi) this.flyTo(this.poi.cam, this.poi.look, 1.5);
    });
    document.getElementById('btn-walk-here').addEventListener('click', () => {
      if (!this.poi) return;
      const p = new THREE.Vector3(this.poi.cam[0], 0, this.poi.cam[2]);
      this.enterWalk(p);
    });
    document.getElementById('walk-touch-controls').querySelectorAll('[data-walk-key]').forEach((button) => {
      const key = button.dataset.walkKey;
      const stop = (event) => { event.preventDefault(); this.walk.keys.delete(key); };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        if (this.mode === 'walk') this.walk.keys.add(key);
      });
      button.addEventListener('pointerup', stop);
      button.addEventListener('pointercancel', stop);
      button.addEventListener('lostpointercapture', stop);
    });
    document.querySelector('[data-walk-exit]').addEventListener('click', () => this.exitWalk(true));
    document.getElementById('btn-reset').addEventListener('click', () => {
      this.setMode('orbit');
      this.flyTo([120, 88, 120], [0, 72, 0], 1.8);
      document.getElementById('info').classList.remove('show');
    });
    document.querySelectorAll('#mode-group .dock-btn').forEach((b) => {
      b.addEventListener('click', () => this.setMode(b.dataset.mode));
    });
    document.querySelectorAll('#time-group .dock-btn').forEach((b) => {
      b.addEventListener('click', () => this.setTime(b.dataset.time));
    });
    document.getElementById('btn-labels').addEventListener('click', (e) => {
      this.labelsOn = !this.labelsOn;
      e.currentTarget.classList.toggle('on', this.labelsOn);
      this._updateLabelVisibility();
    });
    document.getElementById('btn-help').addEventListener('click', () => {
      const help = document.getElementById('help');
      const open = help.classList.toggle('show');
      help.setAttribute('aria-hidden', String(!open));
      document.getElementById('btn-help').setAttribute('aria-expanded', String(open));
    });
    const sidebarEl = document.getElementById('sidebar');
    const syncPoiBtn = () => document.getElementById('btn-poi-open').classList.toggle('on', !sidebarEl.classList.contains('collapsed'));
    document.getElementById('btn-poi-toggle').addEventListener('click', () => {
      sidebarEl.classList.toggle('collapsed');
      syncPoiBtn();
    });
    document.getElementById('btn-poi-open').addEventListener('click', () => {
      sidebarEl.classList.toggle('collapsed');
      syncPoiBtn();
    });
    syncPoiBtn();

    // 巡游控件
    document.getElementById('tour-prev').addEventListener('click', () => this.tourStep(-1));
    document.getElementById('tour-next').addEventListener('click', () => this.tourStep(1));
    document.getElementById('tour-play').addEventListener('click', (e) => {
      this.tourPlaying = !this.tourPlaying;
      e.currentTarget.textContent = this.tourPlaying ? '❚❚' : '▶';
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const help = document.getElementById('help');
        help.classList.remove('show');
        help.setAttribute('aria-hidden', 'true');
        document.getElementById('btn-help').setAttribute('aria-expanded', 'false');
      }
    });
  }

  _initUIList() {
    const tabs = document.getElementById('poi-tabs');
    CATS.forEach((c, i) => {
      const b = document.createElement('button');
      b.textContent = c.name;
      b.className = i === 0 ? 'active' : '';
      b.addEventListener('click', () => {
        tabs.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this._renderList(c.id);
      });
      tabs.appendChild(b);
    });
    this._renderList('all');
  }

  _renderList(cat) {
    const ul = document.getElementById('poi-list');
    ul.innerHTML = '';
    const list = POIS.filter((p) => cat === 'all' || p.cat === cat);
    list.forEach((p, i) => {
      const li = document.createElement('li');
      li.dataset.id = p.id;
      if (this.poi && this.poi.id === p.id) li.classList.add('active');
      li.innerHTML = `<span class="num">${String(i + 1).padStart(2, '0')}</span><span class="nm">${p.name}</span><span class="ty">${CATS.find((c) => c.id === p.cat)?.name || ''}</span>`;
      li.addEventListener('click', () => this.selectPOI(p.id, true));
      ul.appendChild(li);
    });
  }

  /* ---------------- 标签 ---------------- */
  _initLabels() {
    const layer = document.createElement('div');
    layer.id = 'labels';
    document.getElementById('app').appendChild(layer);
    this.labelLayer = layer;
    for (const p of POIS) {
      const el = document.createElement('div');
      el.className = 'poi-label';
      el.innerHTML = `<i></i><span>${p.name}</span>`;
      el.addEventListener('click', (e) => { e.stopPropagation(); this.selectPOI(p.id, true); });
      layer.appendChild(el);
      this.labelEls.push({ poi: p, el });
    }
    this._updateLabelVisibility();
  }

  _updateLabelVisibility() {
    this.labelLayer.style.display = this.labelsOn && !this.walk.active ? 'block' : 'none';
  }

  _updateLabels() {
    if (!this.labelsOn || this.walk.active) return;
    const v = new THREE.Vector3();
    const w = innerWidth, h = innerHeight;
    const placed = [];
    const list = this.labelEls.map((it) => {
      const d = this.camera.position.distanceTo(new THREE.Vector3(it.poi.x, it.poi.y, it.poi.z));
      return { ...it, d };
    }).sort((a, b) => a.d - b.d);
    for (const { poi, el, d } of list) {
      v.set(poi.x, poi.y, poi.z).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      const visible = v.z < 1 && v.x > -1.02 && v.x < 1.02 && v.y > -1.02 && v.y < 1.02 && d < 300;
      let overlap = false;
      if (visible) {
        for (const p of placed) {
          if (Math.abs(p.x - x) < 78 && Math.abs(p.y - y) < 24) { overlap = true; break; }
        }
      }
      if (!visible || overlap) { el.style.display = 'none'; continue; }
      placed.push({ x, y });
      el.style.display = 'flex';
      el.style.transform = `translate(-50%,-100%) translate(${x}px, ${y}px)`;
      el.style.opacity = String(clamp(1.1 - d / 380, 0.35, 0.95));
      el.style.zIndex = String(Math.round(1000 - d));
    }
  }

  /* ---------------- 小地图 ---------------- */
  _initMinimap() {
    this.mm = document.getElementById('minimap-canvas');
    this.mmCtx = this.mm.getContext('2d');
    this.mmBase = document.createElement('canvas');
    this.mmBase.width = this.mm.width; this.mmBase.height = this.mm.height;
    this._drawMinimapBase(this.mmBase.getContext('2d'));
    this.mm.addEventListener('click', (e) => {
      const r = this.mm.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * this.mm.width;
      const my = (e.clientY - r.top) / r.height * this.mm.height;
      const wx = this._mmToWorldX(mx), wz = this._mmToWorldZ(my);
      this.orbit.target.set(wx, heightAt(wx, wz) + 12, wz);
      this.orbit.spherical.radius = 120;
      this.orbit.apply();
      this._toast(`已定位到 (${Math.round(wx)}, ${Math.round(wz)})`);
    });
    this._drawMinimapCamera();
  }

  _mmToWorldX(px) { return -620 + (px / this.mm.width) * 1440; }
  _mmToWorldZ(py) { return -260 + (py / this.mm.height) * 520; }
  _worldToMMX(x) { return ((x + 620) / 1440) * this.mm.width; }
  _worldToMMZ(z) { return ((z + 260) / 520) * this.mm.height; }

  _drawMinimapBase(g) {
    const W = this.mm.width, H = this.mm.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, W, H);

    // 长江（沿河道描粗线）
    const pts = [[-560, 1200], [-540, 800], [-500, 400], [-430, 0], [-470, -400], [-580, -800], [-700, -1200]];
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#a7c4cd'; g.lineWidth = 92;
    g.beginPath();
    pts.forEach(([x, z], i) => {
      const px = this._worldToMMX(x), py = this._worldToMMZ(z);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.stroke();

    // 蛇山山体
    g.strokeStyle = '#c3d3a3'; g.lineWidth = 64;
    g.beginPath();
    for (let x = -230; x <= 900; x += 30) {
      const z = 6 * Math.sin(x / 380) + 4 * Math.sin(x / 130 + 1.2);
      const px = this._worldToMMX(x), py = this._worldToMMZ(z);
      if (x === -230) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    g.strokeStyle = '#b3c58f'; g.lineWidth = 36;
    g.stroke();

    // 园界
    g.setLineDash([5, 4]); g.strokeStyle = 'rgba(150,120,80,0.5)'; g.lineWidth = 1.6;
    g.beginPath();
    const bx = [[-200, -130], [720, -130], [760, 60], [700, 200], [250, 205], [-60, 190], [-200, 120]];
    bx.forEach(([x, z], i) => {
      const px = this._worldToMMX(x), py = this._worldToMMZ(z);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.closePath(); g.stroke(); g.setLineDash([]);

    // 园路
    g.strokeStyle = 'rgba(176,142,96,0.9)'; g.lineWidth = 2.2;
    for (const def of PATH_DEFS) {
      g.beginPath();
      def.forEach(([x, z], i) => {
        const px = this._worldToMMX(x), py = this._worldToMMZ(z);
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.stroke();
    }

    // 景点
    for (const p of POIS) {
      if (p.cat === 'river') continue;
      const px = this._worldToMMX(p.x), py = this._worldToMMZ(p.z);
      if (p.id === 'tower') {
        g.fillStyle = '#b23a2c';
        g.beginPath(); g.arc(px, py, 7.5, 0, 6.283); g.fill();
        g.fillStyle = '#f7e9cf'; g.font = 'bold 9px serif'; g.textAlign = 'center';
        g.fillText('楼', px, py + 3.2);
      } else {
        g.fillStyle = '#c99a44';
        g.beginPath(); g.arc(px, py, 2.6, 0, 6.283); g.fill();
        g.strokeStyle = 'rgba(255,250,240,0.9)'; g.lineWidth = 1; g.stroke();
      }
    }

    // 桥
    g.strokeStyle = 'rgba(90,110,110,0.85)'; g.lineWidth = 3;
    g.beginPath();
    g.moveTo(this._worldToMMX(-205), this._worldToMMZ(-55));
    g.lineTo(this._worldToMMX(-645), this._worldToMMZ(-220));
    g.stroke();

    // 文字
    g.fillStyle = 'rgba(70,55,40,0.65)'; g.font = '10px "Noto Serif SC",serif'; g.textAlign = 'left';
    g.fillText('长江', 8, H - 12);
    g.fillStyle = 'rgba(60,50,40,0.7)'; g.font = '9px serif';
    g.fillText('东门', this._worldToMMX(450) + 6, this._worldToMMZ(62));
    g.fillText('南门', this._worldToMMX(118), this._worldToMMZ(172) + 12);
    g.fillText('西门', this._worldToMMX(-150) - 22, this._worldToMMZ(8));
    g.fillStyle = 'rgba(60,50,40,0.45)'; g.font = '9px serif';
    g.fillText('北 ↑', W - 32, 14);
    g.strokeStyle = 'rgba(120,100,70,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  }

  _drawMinimapCamera() {
    const g = this.mmCtx;
    g.clearRect(0, 0, this.mm.width, this.mm.height);
    g.drawImage(this.mmBase, 0, 0);
    const cx = this._worldToMMX(this.camera.position.x);
    const cy = this._worldToMMZ(this.camera.position.z);
    const tx = this._worldToMMX(this.orbit.target.x);
    const ty = this._worldToMMZ(this.orbit.target.z);
    g.fillStyle = 'rgba(178,58,44,0.9)';
    g.beginPath(); g.arc(cx, cy, 4, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(178,58,44,0.55)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(tx, ty); g.stroke();
    // 视锥
    const ang = Math.atan2(ty - cy, tx - cx);
    const spread = 0.5;
    g.fillStyle = 'rgba(178,58,44,0.12)';
    g.beginPath(); g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ang - spread) * 46, cy + Math.sin(ang - spread) * 46);
    g.lineTo(cx + Math.cos(ang + spread) * 46, cy + Math.sin(ang + spread) * 46);
    g.closePath(); g.fill();
    // 选中点
    if (this.poi) {
      const px = this._worldToMMX(this.poi.x), py = this._worldToMMZ(this.poi.z);
      g.strokeStyle = '#b23a2c'; g.lineWidth = 2;
      g.beginPath(); g.arc(px, py, 7, 0, 6.283); g.stroke();
    }
  }

  _toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /* ---------------- 模式 ---------------- */
  setMode(mode) {
    if (mode === this.mode) return;
    if (this.mode === 'walk') this.exitWalk(true);
    if (mode === 'walk') { this.enterWalk(); return; }
    this.mode = mode;
    document.querySelectorAll('#mode-group .dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    document.getElementById('tour-bar').classList.toggle('show', mode === 'tour');
    document.body.classList.toggle('touring', mode === 'tour');
    if (mode === 'orbit') {
      this.orbit.enabled = true;
      this.tourPlaying = false;
      document.getElementById('tour-play').textContent = '▶';
    } else if (mode === 'tour') {
      this.orbit.enabled = false;
      this.tourPlaying = true;
      document.getElementById('tour-play').textContent = '❚❚';
      this.tourIdx = 0;
      this._tourGo();
    }
  }

  /* ---------------- 巡游 ---------------- */
  _tourGo() {
    const ids = ['tower', 'plaza', 'archway', 'stupa', 'bell', 'baiyun', 'yuefei', 'luomei', 'goose', 'bridge', 'southgate'];
    const id = ids[this.tourIdx % ids.length];
    const poi = POIS.find((p) => p.id === id);
    if (!poi) return;
    this.poi = poi;
    this._showInfo(poi);
    this.flyTo(poi.cam, poi.look, 2.2);
    document.getElementById('tour-step').textContent =
      String(this.tourIdx + 1).padStart(2, '0') + ' / ' + String(ids.length).padStart(2, '0');
    document.getElementById('tour-title').textContent = poi.name;
    document.getElementById('tour-desc').textContent = poi.desc.slice(0, 62) + '…';
    document.getElementById('tour-progress-fill').style.width =
      ((this.tourIdx + 1) / ids.length) * 100 + '%';
    this.tourTimer = 0;
  }

  tourStep(d) {
    const ids = ['tower', 'plaza', 'archway', 'stupa', 'bell', 'baiyun', 'yuefei', 'luomei', 'goose', 'bridge', 'southgate'];
    this.tourIdx = (this.tourIdx + d + ids.length) % ids.length;
    this._tourGo();
  }

  /* ---------------- 漫步 ---------------- */
  enterWalk(at = null) {
    if (this.mode === 'walk') return;
    this.walk.savedCam = this.camera.position.clone();
    this.walk.savedTarget = this.orbit.target.clone();
    this.mode = 'walk';
    this.orbit.enabled = false;
    this.orbit.pointers.clear();
    this.orbit.dragging = null;
    this.walk.keys.clear();
    if (innerWidth <= 620) {
      document.getElementById('info').classList.remove('show');
      document.getElementById('sidebar').classList.add('collapsed');
      document.getElementById('btn-poi-open').classList.remove('on');
    }
    document.body.classList.add('walking');
    document.getElementById('tour-bar').classList.remove('show');
    document.body.classList.remove('touring');
    document.querySelectorAll('#mode-group .dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'walk'));
    const p = at || this.orbit.target.clone();
    p.y = heightAt(p.x, p.z) + 1.7;
    this.camera.position.copy(p);
    this.walk.pos.copy(p);
    // 朝向主楼或当前目标
    const look = new THREE.Vector3(0, 70, 0).sub(p).normalize();
    this.walk.yaw = Math.atan2(-look.x, -look.z);
    this.walk.pitch = Math.asin(clamp(look.y, -1, 1));
    this.walk.jump = 0;
    this._toast('拖动画面转向；触控可用左下方向键移动并点按“退出漫步”');
    const onClick = () => {
      if (this.mode !== 'walk' || navigator.maxTouchPoints > 0) return;
      try {
        const p = this.canvas.requestPointerLock?.();
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* 无指针锁时退回拖拽视角 */ }
    };
    this.canvas.addEventListener('click', onClick);
    this._walkClick = onClick;
    // 兜底：未锁定指针时，按住拖拽也能转向
      this._walkDrag = false;
      this._walkPointer = null;
      this._walkDown = (event) => {
        this._walkDrag = true;
        this._walkPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      };
      this._walkUp = (event) => {
        if (this._walkPointer?.id !== event.pointerId) return;
        this._walkDrag = false;
        this._walkPointer = null;
      };
      this._walkDragMove = (event) => {
        if (this.mode !== 'walk' || this.walk.locked || !this._walkDrag || this._walkPointer?.id !== event.pointerId) return;
        const dx = event.clientX - this._walkPointer.x;
        const dy = event.clientY - this._walkPointer.y;
        this._walkPointer.x = event.clientX;
        this._walkPointer.y = event.clientY;
        this.walk.yaw -= dx * 0.0024;
        this.walk.pitch = clamp(this.walk.pitch - dy * 0.002, -1.2, 1.2);
      };
    this.canvas.addEventListener('pointerdown', this._walkDown);
    addEventListener('pointerup', this._walkUp);
    addEventListener('pointermove', this._walkDragMove);
    this._onWalkMove = (e) => {
      if (!this.walk.locked) return;
      this.walk.yaw -= e.movementX * 0.0022;
      this.walk.pitch = clamp(this.walk.pitch - e.movementY * 0.0018, -1.2, 1.2);
    };
    this._onLock = () => {
      this.walk.locked = document.pointerLockElement === this.canvas;
    };
    document.addEventListener('mousemove', this._onWalkMove);
    document.addEventListener('pointerlockchange', this._onLock);
    this._onKey = (e) => {
      if (this.mode !== 'walk') return;
      if (['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'Shift', ' '].includes(e.key)) e.preventDefault();
      this.walk.keys.add(e.key.toLowerCase());
      if (e.key === ' ') this.walk.jump = 1;
      if (e.key === 'Escape') this.exitWalk(true);
    };
    this._onKeyUp = (e) => this.walk.keys.delete(e.key.toLowerCase());
    addEventListener('keydown', this._onKey);
    addEventListener('keyup', this._onKeyUp);
    this._updateLabelVisibility();
  }

  exitWalk(restore = false) {
    if (this.mode !== 'walk') return;
    document.body.classList.remove('walking');
    document.exitPointerLock?.();
    document.removeEventListener('mousemove', this._onWalkMove);
    document.removeEventListener('pointerlockchange', this._onLock);
    removeEventListener('keydown', this._onKey);
    removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('click', this._walkClick);
    this.canvas.removeEventListener('pointerdown', this._walkDown);
    removeEventListener('pointerup', this._walkUp);
    removeEventListener('pointermove', this._walkDragMove);
    this.mode = 'orbit';
    this.orbit.enabled = true;
    document.querySelectorAll('#mode-group .dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'orbit'));
    if (restore && this.walk.savedCam) {
      this.camera.position.copy(this.walk.savedCam);
      this.orbit.target.copy(this.walk.savedTarget);
      const off = this.camera.position.clone().sub(this.orbit.target);
      const sph = new THREE.Spherical().setFromVector3(off);
      this.orbit.spherical.set(sph.radius, clamp(sph.phi, 0.08, 1.52), sph.theta);
      this.orbit.apply();
    }
    this._updateLabelVisibility();
  }

  _updateWalk(dt) {
    const w = this.walk;
    const speed = (w.keys.has('shift') ? 26 : 8.5) * dt;
    const fwd = new THREE.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
    const right = new THREE.Vector3(Math.cos(w.yaw), 0, -Math.sin(w.yaw));
    const move = new THREE.Vector3();
    if (w.keys.has('w')) move.add(fwd);
    if (w.keys.has('s')) move.sub(fwd);
    if (w.keys.has('d')) move.add(right);
    if (w.keys.has('a')) move.sub(right);
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      w.pos.x += move.x;
      w.pos.z += move.z;
    }
    // 跳跃 / 登高
    if (w.jump > 0.01) { w.jump *= Math.exp(-3.2 * dt); }
    const ground = heightAt(w.pos.x, w.pos.z) + 1.7;
    w.pos.y = damp(w.pos.y, ground, 12, dt) + w.jump * 0.6;
    this.camera.position.copy(w.pos);
    const dir = new THREE.Vector3(
      Math.cos(w.pitch) * -Math.sin(w.yaw),
      Math.sin(w.pitch),
      Math.cos(w.pitch) * -Math.cos(w.yaw)
    );
    this.camera.lookAt(this.camera.position.clone().add(dir));
  }

  /* ---------------- 主循环 ---------------- */
  _loop() {
    const tick = () => {
      requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.1);
      const t = this.clock.elapsedTime;
      if (!this.ready) return;

      if (this.mode === 'walk') {
        this._updateWalk(dt);
      } else if (this.flying) {
        this.flyer.update(dt, this.camera, this.orbit.target);
      } else if (this.mode === 'orbit') {
        this.orbit.update(dt);
      } else if (this.mode === 'tour') {
        this.flyer.update(dt, this.camera, this.orbit.target);
        if (this.tourPlaying) {
          this.tourTimer += dt;
          if (this.tourTimer > 8.2 && !this.flying) this.tourStep(1);
        }
      }

      this.world.update(dt, this.camera);
      updateProps({
        cranes: this.cranes, petals: this.petals, boats: this.boats,
      }, t, dt, this.camera, this.world.env);
      this._applyNight(dt);
      this._updateLabels();
      this._drawMinimapCamera();
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }
}

/* ================================================================== *
 *  启动
 * ================================================================== */
const app = new App();
app.build().catch((err) => {
  console.error(err);
  const el = document.getElementById('err');
  el.style.display = 'block';
  el.textContent = '初始化失败：' + (err && err.stack ? err.stack : err);
});
window.__app = app;
