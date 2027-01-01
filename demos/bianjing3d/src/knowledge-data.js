/**
 * 《汴京 · 清明》知识交互数据模块
 * 包含六境史料考据卡片、时辰光照预设与 AI 创作及工程核验说明。
 * 坐标与时间轴严格对齐 demos/bianjing3d/main.js 实测三维场景。
 */

export const PROVENANCE_META = {
  original: { id: "original", label: "原卷可见", color: "#b3342a", pigment: "朱砂", desc: "可在故宫博物院藏张择端《清明上河图》卷中辨认的图像细节。" },
  literature: { id: "literature", label: "文献记载", color: "#35648b", pigment: "石青", desc: "史籍和馆藏说明中的记述，具体出处见各境引文。" },
  scholarship: { id: "scholarship", label: "学者解读", color: "#d6a433", pigment: "藤黄", desc: "研究者对图像、制度或寓意的解释，可能另有异说。" },
  ai_staging: { id: "ai_staging", label: "AI演绎", color: "#817d74", pigment: "淡墨", desc: "为三维叙事补设的场景、动作和视觉效果。" },
  simulation: { id: "simulation", label: "模型实测", color: "#348677", pigment: "青绿", desc: "以本场景桥船模型计算的实验结果，只适用于当前模型。" },
};
export const PROVENANCE_ORDER = Object.keys(PROVENANCE_META);
export const EXPERIMENT_DISCLAIMER = "桥船比例经艺术化调整。净空与碰撞数据来自当前三维模型实时几何计算，40 厘米为本实验设定的安全余量阈值，不代表北宋真实虹桥测绘尺寸；枯水/汛期水位为实验情境假设。";

export const LANDMARKS = [
  {
    id: "countryside",
    index: 1,
    name: "郊野晨雾",
    shortName: "郊野",
    seal: "疏林",
    subtitle: "汴京城外 · 卷首疏林薄雾与早春寒意",
    tourTime: 10.0,
    cam: [66.0, 4.4, -9.2, 54.0, 2.8, -9.0],
    pin: [55.0, 2.8, -9.0],
    facts: [
      {
        label: "郊外驮队",
        provenance: "original",
        text: "卷首疏林间，一队毛驴驮着货物沿小路行进，前后有人相随。",
      },
      {
        label: "清明插柳",
        provenance: "literature",
        text: "《东京梦华录》载清明“四野如市”，返城轿顶“以杨柳杂花装簇顶上，四垂遮映”，与原卷踏青归城队伍相合。",
      },
      {
        label: "疏朗起笔",
        provenance: "original",
        text: "村舍掩映在树丛间，田间小路上行人稀疏。沿卷向左，屋舍与舟车渐渐密集。",
      },
    ],
    hiddenProvenance: "scholarship",
    hiddenDetail:
      "驮筐里的货物是什么？余辉将其解读为木炭，并联系画中卸货场景讨论京城的燃料供应。货物种类和季节判断都涉及图像解释。",
    source:
      "〔宋〕孟元老《东京梦华录》卷七《清明节》；北宋张择端《清明上河图》卷（北京故宫博物院藏，文物号新00087177，公有领域）；余辉关于《清明上河图》物候与运炭线索之图像考证。",
  },
  {
    id: "canal",
    index: 2,
    name: "汴河漕运",
    shortName: "汴河",
    seal: "漕运",
    subtitle: "东南漕运 · 舟楫与码头搬运",
    tourTime: 27.0,
    cam: [34.0, 2.8, -9.2, 14.0, 3.2, -3.0],
    pin: [22.5, 3.2, -6.5],
    facts: [
      {
        label: "京师命脉",
        provenance: "literature",
        text: "《东京梦华录》卷一《河道》记汴河从洛口分水入京，向东经泗州入淮，东南粮食和物产经此运往京城。",
      },
      {
        label: "码头搬运",
        provenance: "original",
        text: "汴河岸边停着货船，船岸之间架起跳板，脚夫背负货包往来。",
      },
      {
        label: "水门夜闸",
        provenance: "literature",
        text: "《东京梦华录》卷一《东都外城》记载，东水门跨汴河而建，夜间铁裹的窗门像闸一样垂到水面。",
      },
    ],
    hiddenProvenance: "scholarship",
    hiddenDetail:
      "有人把码头上递交的小物件解释为记录搬运数量的签筹。仅凭画面，难以确定货物归属和工钱的结算方式。",
    source:
      "〔宋〕孟元老《东京梦华录》卷一《河道》《东都外城》；〔元〕脱脱等《宋史》卷九十三《河渠志三》；北宋张择端《清明上河图》卷（北京故宫博物院藏，公有领域）；余辉相关图像考证。",
  },
  {
    id: "bridge",
    index: 3,
    name: "虹桥惊险",
    shortName: "虹桥",
    seal: "飞虹",
    subtitle: "汴河木拱 · 漕船落桅过桥",
    tourTime: 46.0,
    cam: [12.4, 5.8, -9.6, 0.4, 3.6, 0.0],
    pin: [0.0, 8.0, 0.0],
    hasBridgeLab: true,
    facts: [
      {
        label: "无柱木拱",
        provenance: "original",
        text: "木桥横跨汴河，桥下不见水中桥墩。桥面上行人、车马和摊铺挤在一起。",
      },
      {
        label: "桥名考辨",
        provenance: "literature",
        text: "人们通常把画中的木桥叫作“虹桥”，故宫藏品说明亦称“上土桥”。《东京梦华录》卷一《河道》分别记有虹桥与上土桥，本作沿用通称。",
      },
      {
        label: "落桅过桥",
        provenance: "original",
        text: "故宫藏品说明写道，桥下漕船“正放倒桅杆欲穿过桥孔”。船工忙着操船，桥上有人围观。",
      },
      {
        label: "撞拱推演",
        provenance: "simulation",
        text: "若未及时放倒高桅，漕船能过桥吗？在模型中，桅顶即使低于桥心板底，仍可能碰到更低的木肋。改变水位和落桅角即可检验。",
      },
    ],
    hiddenProvenance: "ai_staging",
    hiddenDetail:
      "回放中，船在预测接触位置之前急刹。绷绳声、船头起伏与两圈水波是视听演绎。朱红墨圈标出推算的接触点，船并未真的撞上桥。",
    source:
      "故宫博物院《张择端清明上河图卷》藏品说明（新00087177）、〔宋〕孟元老《东京梦华录》卷一《河道》及本作三维桥船模型。",
  },
  {
    id: "gate",
    index: 4,
    name: "城楼驼队",
    shortName: "城楼",
    seal: "城关",
    subtitle: "城门内外 · 驼队与往来行人",
    tourTime: 68.5,
    cam: [-9.2, 4.6, -4.5, -26.2, 7.6, -20.0],
    pin: [-23.5, 10.6, -15.2],
    facts: [
      {
        label: "过梁城门",
        provenance: "scholarship",
        text: "有研究从平顶门洞与门楼形制讨论城门的位置。画面可能省略部分建筑，具体是哪一座城门仍有不同看法。",
      },
      {
        label: "驼队穿门",
        provenance: "original",
        text: "驼队穿行城门，驼背驮着货包。城门内外还能看到脚夫、车马和沿街铺面。",
      },
      {
        label: "城防之议",
        provenance: "scholarship",
        text: "余辉从城门附近少见守卫盘查等细节，提出画面或暗示城防松弛。这是对画意的一种解释，无法据此断定当时的守备状况。",
      },
    ],
    hiddenProvenance: "scholarship",
    hiddenDetail:
      "余辉的“画谏”说把城门、漕船等处的情节连起来，读出画家借繁华景象寄托忧思的用意。画家是否有意进谏，尚无定论。",
    source:
      "故宫博物院藏张择端《清明上河图》卷、郭黛姮主编《中国古代建筑史》第三卷、余辉《〈清明上河图〉最后“三问”：问病、问命、问道》。",
  },
  {
    id: "storyteller",
    index: 5,
    name: "河岸说书",
    shortName: "说书",
    seal: "瓦舍",
    subtitle: "京瓦伎艺 · 街头「说话」与百业听客",
    tourTime: 74.5,
    cam: [-29.6, 3.1, -13.0, -38.2, 2.3, -9.0],
    pin: [-38.5, 2.6, -9.0],
    facts: [
      {
        label: "宋称说话",
        provenance: "literature",
        text: "《东京梦华录》卷五《京瓦伎艺》列举说话艺人，记有霍四究说《三分》、尹常卖说《五代史》。",
      },
      {
        label: "瓦舍勾栏",
        provenance: "literature",
        text: "《东京梦华录》载桑家瓦子、中瓦、里瓦有大小勾栏五十余座，大棚可容数千人，“不以风雨寒暑，诸棚看人，日日如是”。",
      },
      {
        label: "街头围听",
        provenance: "ai_staging",
        text: "本作把说话艺人安排在河岸，又在台前围上一圈听众。站位、服饰组合和动作是为这个镜头设计的。",
      },
    ],
    hiddenProvenance: "ai_staging",
    hiddenDetail:
      "河岸的“说书”旗幡和木台是本作为标明演出地点添加的布景。文献记有说话艺人，不能据此确定原卷中某一群人正在听书。",
    source:
      "〔宋〕孟元老《东京梦华录》卷二《东角楼街巷》、卷五《京瓦伎艺》。河岸布景由本作设计。",
  },
  {
    id: "market",
    index: 6,
    name: "正店医铺",
    shortName: "街市",
    seal: "市井",
    subtitle: "孙羊正店彩楼欢门 · 赵太丞家招牌",
    tourTime: 78.4,
    cam: [-50.5, 4.8, 1.8, -54.5, 4.2, -16.5],
    pin: [-54.4, 5.2, -13.4],
    facts: [
      {
        label: "七十二正店",
        provenance: "literature",
        text: "《东京梦华录》卷二《酒楼》记京城有七十二户正店，此外还有许多脚店。",
      },
      {
        label: "彩楼欢门",
        provenance: "original",
        text: "街边酒楼门前扎起高大的彩楼，门旁可以辨出“孙羊正店”的招牌。",
      },
      {
        label: "太丞医铺",
        provenance: "original",
        text: "卷尾可见“赵太丞家”招牌，旁边的长牌上写有集香丸、大理中丸等药名。",
      },
    ],
    hiddenProvenance: "scholarship",
    hiddenDetail:
      "余辉把卷尾医铺与酒肆等细节联系起来，提出借“问病”寄托讽谏的读法。招牌文字可辨，寓意仍有讨论余地。",
    source:
      "故宫博物院藏张择端《清明上河图》卷、〔宋〕孟元老《东京梦华录》卷二《酒楼》、余辉《〈清明上河图〉最后“三问”：问病、问命、问道》。",
  },
];

export const TIME_PRESETS = [
  { id: "dawn", label: "卯时 · 晨雾", value: 0.08 },
  { id: "noon", label: "午时 · 晴光", value: 0.52 },
  { id: "dusk", label: "酉时 · 暮色", value: 0.92 },
];

export const ATTRIBUTION_DATA = {
  title: "画卷说明 · AI 创作与历史考据",
  subtitle: "把北宋汴京长卷化为可漫游、可实测净空的三维水墨空间",
  sections: [
    {
      heading: "历史文献与公有领域依据",
      bullets: [
        "致敬原作：参考故宫藏北宋张择端《清明上河图》（公有领域）的空间推进节奏，未使用原画贴图。",
        "文献互证：建筑、舟楫与市井风俗参考《东京梦华录》《宋史》及公开学术研究，涵盖贯木拱桥、正店彩楼与瓦舍说话。",
        EXPERIMENT_DISCLAIMER,
        "场景演绎：孙羊正店与赵太丞家在三维街市中压缩并置。急刹水波为视觉演绎。",
        "考据边界：画中“清明”释义、部分招牌与人数统计尚存学界争议；全城尺度经艺术压缩，属数字化示意而非考古复原。",
      ],
    },
    {
      heading: "AI 生成资产与创作流程",
      bullets: [
        "选型迭代：早期 10 次原画裁切图生 3D 因几何破损弃用，后改用 25 组文生 3D 提示词，人工筛除 3 件陡坡桥体候选。",
        "实景资产：最终入景共 22 件轻量化三维模型，涵盖木拱桥、客船、城楼、彩楼、酒肆医铺、车马草木及 8 类市井人物。",
        "编程辅助：Three.js 场景编排、虹桥净空物理实验与检测脚本借助 AI 编程工具起草，经多轮人工审校与实拍调优。",
      ],
    },
    {
      heading: "Three.js 水墨着色器与人工几何核验",
      bullets: [
        "实时水墨着色器：基于 Three.js 注入绢本淡设色补丁，叠加深度与明度断笔描边、宣纸肌理及多层流动水波。",
        "无骨骼步态动画：通过顶点着色器驱动 8 类市井人物与驼、驴的四肢步态循环，按移速自动匹配迈步频率。",
        "射线几何实测：逐点发射射线实测船底龙骨、桥拱净空与桥面高度表，驱动客船急刹停泊与净空实验物理计算。",
        "采样碰撞核验：按 0.5 秒步长检查 90 秒导览中的建筑与舟船碰撞，按 1 秒步长抽查行人间距，并在漫游中拦截涉水与穿墙。",
      ],
    },
  ],
  limitations:
    "1. 城门洞当前为实心模型，漫游时无法穿行门洞进入城内后街；\n2. 人物模型仅 8 类，近景密集处可见外观重复；\n3. 部分近景屋檐与招牌存在几何褶皱；\n4. 环境水声与古琴泛音由浏览器 Web Audio 实时合成，仅作氛围示意，非古乐实录；\n5. 移动端已适配虚拟摇杆与触控环顾，旧款设备因实时水墨后处理开销帧率可能偏低。",
  licenseNote:
    "《清明上河图》原作属公有领域文化遗产；本作品为纯前端开源文化知识交互演示，离线自洽运行，不含任何外部链接或推广导流内容。",
};
