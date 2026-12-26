/**
 * KINETIC · 律动 — Domain Exercise Library, Templates, Achievements & Seed Generator
 * Canonical Muscle Group IDs:
 * chest, back, shoulders, biceps, triceps, core, quads, hamstrings, glutes, calves, cardio
 */

export const MUSCLE_GROUPS = [
  { id: 'chest', label: '胸肌', enLabel: 'Chest', category: 'upper' },
  { id: 'back', label: '背部', enLabel: 'Back', category: 'upper' },
  { id: 'shoulders', label: '肩部', enLabel: 'Shoulders', category: 'upper' },
  { id: 'biceps', label: '二头肌', enLabel: 'Biceps', category: 'upper' },
  { id: 'triceps', label: '三头肌', enLabel: 'Triceps', category: 'upper' },
  { id: 'core', label: '核心', enLabel: 'Core', category: 'core' },
  { id: 'quads', label: '股四头肌', enLabel: 'Quads', category: 'lower' },
  { id: 'hamstrings', label: '腘绳肌', enLabel: 'Hamstrings', category: 'lower' },
  { id: 'glutes', label: '臀部', enLabel: 'Glutes', category: 'lower' },
  { id: 'calves', label: '小腿', enLabel: 'Calves', category: 'lower' },
  { id: 'cardio', label: '心肺有氧', enLabel: 'Cardio', category: 'cardio' },
];

export const MUSCLE_GROUP_MAP = Object.fromEntries(
  MUSCLE_GROUPS.map((m) => [m.id, m])
);

export const EQUIPMENT_TYPES = ['杠铃', '哑铃', '器械', '自重', '绳索', '有氧'];

export const EXERCISES = [
  // ── 胸肌 (chest) ──────────────────────────────────────────────────────────
  {
    id: 'barbell-bench-press',
    name: '杠铃平板卧推',
    enName: 'Barbell Bench Press',
    muscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 8,
    defaultWeight: 60,
    cue: '肩胛下沉内收贴紧凳面，下放至胸骨下沿轻触后发力推起。',
  },
  {
    id: 'incline-db-press',
    name: '上斜哑铃卧推',
    enName: 'Incline Dumbbell Press',
    muscle: 'chest',
    secondaryMuscles: ['shoulders', 'triceps'],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 10,
    defaultWeight: 22,
    cue: '凳面调至30°，小臂垂直地面，顶端控制不碰撞哑铃。',
  },
  {
    id: 'cable-chest-fly',
    name: '绳索夹胸',
    enName: 'Cable Chest Fly',
    muscle: 'chest',
    secondaryMuscles: ['shoulders'],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 15,
    cue: '手肘微屈固定角度，如环抱大树般向胸前中线挤压停顿1秒。',
  },
  {
    id: 'chest-dip',
    name: '双杠臂屈伸',
    enName: 'Chest Dip',
    muscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 0,
    cue: '躯干微前倾约20°，控制下放至大臂平行地面后稳步推起。',
  },
  {
    id: 'push-up',
    name: '标准俯卧撑',
    enName: 'Classic Push-Up',
    muscle: 'chest',
    secondaryMuscles: ['triceps', 'core', 'shoulders'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 0,
    cue: '核心与臀部收紧呈一直线，手肘与躯干夹角约45°避免耸肩。',
  },

  // ── 背部 (back) ───────────────────────────────────────────────────────────
  {
    id: 'pull-up',
    name: '引体向上',
    enName: 'Pull-Up',
    muscle: 'back',
    secondaryMuscles: ['biceps', 'core'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 8,
    defaultWeight: 0,
    cue: '先沉肩启动，想象用手肘向腰侧拉近，下巴过杠后慢放还原。',
  },
  {
    id: 'lat-pulldown',
    name: '高位下拉',
    enName: 'Lat Pulldown',
    muscle: 'back',
    secondaryMuscles: ['biceps'],
    equipment: '器械',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 10,
    defaultWeight: 45,
    cue: '挺胸微后仰，下拉横杆至锁骨上方，离心过程保持背部张力。',
  },
  {
    id: 'barbell-row',
    name: '俯身杠铃划船',
    enName: 'Barbell Bent-Over Row',
    muscle: 'back',
    secondaryMuscles: ['biceps', 'hamstrings', 'core'],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 10,
    defaultWeight: 55,
    cue: '髋部折叠保持脊柱中立，贴腿将杠铃拉向肚脐方向并夹紧肩胛。',
  },
  {
    id: 'seated-cable-row',
    name: '坐姿绳索划船',
    enName: 'Seated Cable Row',
    muscle: 'back',
    secondaryMuscles: ['biceps', 'shoulders'],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 42.5,
    cue: '保持躯干稳定不借力晃动，大臂贴近身侧向后挤压中背。',
  },
  {
    id: 'one-arm-db-row',
    name: '单臂哑铃划船',
    enName: 'Single-Arm Dumbbell Row',
    muscle: 'back',
    secondaryMuscles: ['biceps', 'core'],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 20,
    cue: '非发力侧稳固支撑，将哑铃沿弧线拉向髋部而非垂直向上。',
  },
  {
    id: 'thoracic-cat-cow',
    name: '胸椎猫牛伸展',
    enName: 'Thoracic Cat-Cow Flow',
    muscle: 'back',
    secondaryMuscles: ['core', 'shoulders'],
    equipment: '自重',
    type: 'timed',
    defaultSets: 2,
    defaultReps: 60,
    defaultWeight: 0,
    cue: '配合呼吸逐节活动脊柱，吸气展胸沉腹，呼气拱背推离地面。',
  },

  // ── 肩部 (shoulders) ──────────────────────────────────────────────────────
  {
    id: 'overhead-press',
    name: '站姿杠铃推举',
    enName: 'Barbell Overhead Press',
    muscle: 'shoulders',
    secondaryMuscles: ['triceps', 'core'],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 8,
    defaultWeight: 37.5,
    cue: '收紧臀腹防止腰椎反弓，杠铃贴近面部垂直推至头顶锁定。',
  },
  {
    id: 'seated-db-press',
    name: '坐姿哑铃推举',
    enName: 'Seated Dumbbell Press',
    muscle: 'shoulders',
    secondaryMuscles: ['triceps'],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 16,
    cue: '手肘略微前置约30°保护肩关节，下放至耳垂高度平稳推起。',
  },
  {
    id: 'db-lateral-raise',
    name: '哑铃侧平举',
    enName: 'Dumbbell Lateral Raise',
    muscle: 'shoulders',
    secondaryMuscles: [],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 15,
    defaultWeight: 8,
    cue: '沉肩避免斜方肌代偿，以手肘引导向两侧抬至与肩同高。',
  },
  {
    id: 'cable-face-pull',
    name: '绳索面拉',
    enName: 'Cable Face Pull',
    muscle: 'shoulders',
    secondaryMuscles: ['back'],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 20,
    cue: '滑轮与眉齐平，向面部拉开同时做肩外旋，强化后束与体态。',
  },
  {
    id: 'rear-delt-fly',
    name: '器械反向飞鸟',
    enName: 'Reverse Pec Deck Fly',
    muscle: 'shoulders',
    secondaryMuscles: ['back'],
    equipment: '器械',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 25,
    cue: '胸口轻贴靠垫，手臂微屈向两侧水平展开，专注三角肌后束收缩。',
  },

  // ── 二头肌 (biceps) ───────────────────────────────────────────────────────
  {
    id: 'barbell-curl',
    name: '杠铃弯举',
    enName: 'Barbell Bicep Curl',
    muscle: 'biceps',
    secondaryMuscles: [],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 25,
    cue: '大臂贴紧躯干不动，顶峰挤压1秒，慢速控制下放到底端。',
  },
  {
    id: 'incline-db-curl',
    name: '上斜哑铃弯举',
    enName: 'Incline Dumbbell Curl',
    muscle: 'biceps',
    secondaryMuscles: [],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 10,
    cue: '靠背调至45°充分拉长二头长头，避免借力摆动大臂。',
  },
  {
    id: 'cable-hammer-curl',
    name: '绳索锤式弯举',
    enName: 'Rope Hammer Curl',
    muscle: 'biceps',
    secondaryMuscles: [],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 18,
    cue: '对握绳索保持手腕中立，均匀发力强化肱肌与前臂线条。',
  },

  // ── 三头肌 (triceps) ──────────────────────────────────────────────────────
  {
    id: 'cable-tricep-pushdown',
    name: '绳索三头下压',
    enName: 'Cable Tricep Pushdown',
    muscle: 'triceps',
    secondaryMuscles: [],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 22.5,
    cue: '肘关节锁在腰侧，下压至底端微微外分绳索以彻底收紧三头。',
  },
  {
    id: 'overhead-tricep-ext',
    name: '过头绳索臂屈伸',
    enName: 'Overhead Cable Extension',
    muscle: 'triceps',
    secondaryMuscles: ['core'],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 18,
    cue: '大臂贴近耳侧固定，充分拉伸三头肌长头后向前上方伸展。',
  },
  {
    id: 'db-skull-crusher',
    name: '仰卧哑铃臂屈伸',
    enName: 'Dumbbell Skull Crusher',
    muscle: 'triceps',
    secondaryMuscles: [],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 12,
    cue: '大臂略微后倾保持持续张力，控制哑铃落至太阳穴两侧。',
  },

  // ── 核心 (core) ───────────────────────────────────────────────────────────
  {
    id: 'plank',
    name: '平板支撑',
    enName: 'Forearm Plank',
    muscle: 'core',
    secondaryMuscles: ['shoulders', 'glutes'],
    equipment: '自重',
    type: 'timed',
    defaultSets: 3,
    defaultReps: 60,
    defaultWeight: 0,
    cue: '骨盆微后倾收紧腹部与臀部，保持均匀深呼吸不塌腰。',
  },
  {
    id: 'dead-bug',
    name: '死虫式核心控制',
    enName: 'Dead Bug',
    muscle: 'core',
    secondaryMuscles: [],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 0,
    cue: '下背部全程压实垫面，对侧手脚缓慢伸展并配合呼气稳住骨盆。',
  },
  {
    id: 'hanging-leg-raise',
    name: '悬垂举腿',
    enName: 'Hanging Leg Raise',
    muscle: 'core',
    secondaryMuscles: ['back'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 0,
    cue: '卷动骨盆带动双腿上抬而非单纯屈髋，减少身体前后惯性晃动。',
  },
  {
    id: 'cable-woodchop',
    name: '绳索伐木转体',
    enName: 'Cable Woodchopper',
    muscle: 'core',
    secondaryMuscles: ['shoulders'],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 15,
    cue: '双臂伸直由核心旋转带动手柄斜向切下，控制回放抗旋转。',
  },
  {
    id: 'ab-wheel-rollout',
    name: '健腹轮滚动',
    enName: 'Ab Wheel Rollout',
    muscle: 'core',
    secondaryMuscles: ['back', 'shoulders'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 0,
    cue: '微含胸收紧腹直肌，向前滚出至能控住腰椎的极限后用腹部拉回。',
  },
  {
    id: 'bird-dog',
    name: '鸟狗式脊柱稳定',
    enName: 'Bird-Dog Stability',
    muscle: 'core',
    secondaryMuscles: ['glutes', 'back'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 0,
    cue: '四足跪姿保持骨盆水平，对侧手脚向前后远端延伸停顿2秒。',
  },

  // ── 股四头肌 (quads) ──────────────────────────────────────────────────────
  {
    id: 'barbell-back-squat',
    name: '杠铃深蹲',
    enName: 'Barbell Back Squat',
    muscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings', 'core'],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 8,
    defaultWeight: 75,
    cue: '足底三点抓地、核心充气加压，屈髋屈膝同步下蹲至大腿低于水平。',
  },
  {
    id: 'bulgarian-split-squat',
    name: '保加利亚分腿蹲',
    enName: 'Bulgarian Split Squat',
    muscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 10,
    defaultWeight: 14,
    cue: '前脚稳固发力，膝盖顺脚尖方向下沉，保持骨盆端正不侧倾。',
  },
  {
    id: 'leg-press',
    name: '倒蹬机腿举',
    enName: 'Leg Press',
    muscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: '器械',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 12,
    defaultWeight: 110,
    cue: '下背紧贴靠垫，下放到底部不翘臀，推起时膝盖微屈勿超伸锁死。',
  },
  {
    id: 'goblet-squat',
    name: '高脚杯深蹲',
    enName: 'Goblet Squat',
    muscle: 'quads',
    secondaryMuscles: ['glutes', 'core'],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 18,
    cue: '双手捧哑铃贴近胸口，挺直上身垂直下蹲，非常适合唤醒下肢。',
  },
  {
    id: 'leg-extension',
    name: '坐姿腿屈伸',
    enName: 'Leg Extension',
    muscle: 'quads',
    secondaryMuscles: [],
    equipment: '器械',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 40,
    cue: '膝关节对齐转轴，踢起至顶峰停顿1秒感受股四头肌收紧。',
  },

  // ── 腘绳肌 (hamstrings) ───────────────────────────────────────────────────
  {
    id: 'romanian-deadlift',
    name: '罗马尼亚硬拉',
    enName: 'Romanian Deadlift',
    muscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'back'],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 10,
    defaultWeight: 65,
    cue: '膝盖微屈固定角度，杠铃紧贴大腿向下屈髋直至腘绳肌有明显牵拉感。',
  },
  {
    id: 'lying-leg-curl',
    name: '俯卧腿弯举',
    enName: 'Lying Leg Curl',
    muscle: 'hamstrings',
    secondaryMuscles: ['calves'],
    equipment: '器械',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 35,
    cue: '髋部压实靠垫不借力抬臀，慢速控制回放强化大腿后侧。',
  },
  {
    id: 'db-rdl',
    name: '哑铃直腿硬拉',
    enName: 'Dumbbell RDL',
    muscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'back'],
    equipment: '哑铃',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 20,
    cue: '肩胛向后收紧，臀部水平后推，站起时用臀腿发力而非挺腰。',
  },
  {
    id: 'world-greatest-stretch',
    name: '世界最伟大拉伸',
    enName: "World's Greatest Stretch",
    muscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'back', 'quads'],
    equipment: '自重',
    type: 'timed',
    defaultSets: 2,
    defaultReps: 60,
    defaultWeight: 0,
    cue: '箭步蹲撑地配合胸椎旋转与后侧腿伸展，左右交替打开全身链条。',
  },

  // ── 臀部 (glutes) ─────────────────────────────────────────────────────────
  {
    id: 'barbell-hip-thrust',
    name: '杠铃臀推',
    enName: 'Barbell Hip Thrust',
    muscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'quads'],
    equipment: '杠铃',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 10,
    defaultWeight: 80,
    cue: '肩胛下缘靠稳长凳，收下巴目视前方，顶峰保持骨盆后倾夹紧臀部。',
  },
  {
    id: 'cable-glute-kickback',
    name: '绳索后踢腿',
    enName: 'Cable Glute Kickback',
    muscle: 'glutes',
    secondaryMuscles: ['hamstrings'],
    equipment: '绳索',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 12.5,
    cue: '保持腰椎稳定不反弓，用臀大肌发力向后上方伸髋并控制回落。',
  },
  {
    id: 'glute-bridge',
    name: '自重单腿臀桥',
    enName: 'Single-Leg Glute Bridge',
    muscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'core'],
    equipment: '自重',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 12,
    defaultWeight: 0,
    cue: '脚跟蹬地发力，顶峰双侧骨盆保持同一高度，感受臀肌精准激活。',
  },
  {
    id: 'hip-abduction',
    name: '坐姿髋外展',
    enName: 'Seated Hip Abduction',
    muscle: 'glutes',
    secondaryMuscles: [],
    equipment: '器械',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 45,
    cue: '身体略前倾，控制节奏向外展开双膝，雕刻臀中肌饱满线条。',
  },
  {
    id: 'pigeon-hip-opener',
    name: '鸽子式开髋拉伸',
    enName: 'Pigeon Hip Opener',
    muscle: 'glutes',
    secondaryMuscles: ['hamstrings'],
    equipment: '自重',
    type: 'timed',
    defaultSets: 2,
    defaultReps: 60,
    defaultWeight: 0,
    cue: '前腿小腿温和横置，随着深呼气让骨盆自然沉向垫面释放紧绷。',
  },

  // ── 小腿 (calves) ─────────────────────────────────────────────────────────
  {
    id: 'standing-calf-raise',
    name: '站姿提踵',
    enName: 'Standing Calf Raise',
    muscle: 'calves',
    secondaryMuscles: [],
    equipment: '器械',
    type: 'strength',
    defaultSets: 4,
    defaultReps: 15,
    defaultWeight: 50,
    cue: '底端充分拉伸跟腱停顿1秒，用大脚趾球发力推至最高点。',
  },
  {
    id: 'seated-calf-raise',
    name: '坐姿提踵',
    enName: 'Seated Calf Raise',
    muscle: 'calves',
    secondaryMuscles: [],
    equipment: '器械',
    type: 'strength',
    defaultSets: 3,
    defaultReps: 15,
    defaultWeight: 35,
    cue: '屈膝状态重点刺激比目鱼肌，全程匀速避免靠弹震借力。',
  },

  // ── 心肺有氧 (cardio) ─────────────────────────────────────────────────────
  {
    id: 'incline-treadmill-walk',
    name: '爬坡有氧快走',
    enName: 'Incline Treadmill Walk',
    muscle: 'cardio',
    secondaryMuscles: ['glutes', 'calves', 'hamstrings'],
    equipment: '有氧',
    type: 'cardio',
    defaultSets: 1,
    defaultReps: 20,
    defaultWeight: 0,
    cue: '坡度8%–12%、速度4.5–5.5km/h，轻摆双臂不扶把手维持Zone 2心率。',
  },
  {
    id: 'rowing-intervals',
    name: '划船机间歇冲刺',
    enName: 'Rowing Machine Intervals',
    muscle: 'cardio',
    secondaryMuscles: ['back', 'quads', 'core'],
    equipment: '有氧',
    type: 'cardio',
    defaultSets: 5,
    defaultReps: 2,
    defaultWeight: 0,
    cue: '按「蹬腿—后仰—拉臂」顺序发力，每组2分钟高桨频配60秒缓划。',
  },
  {
    id: 'assault-bike-hiit',
    name: '风阻单车 HIIT',
    enName: 'Air Bike HIIT',
    muscle: 'cardio',
    secondaryMuscles: ['quads', 'shoulders'],
    equipment: '有氧',
    type: 'cardio',
    defaultSets: 6,
    defaultReps: 1,
    defaultWeight: 0,
    cue: '手脚协同全力冲刺30秒+轻松恢复30秒，保持核心稳定不耸肩。',
  },
  {
    id: 'jump-rope',
    name: '节奏跳绳',
    enName: 'Rhythm Jump Rope',
    muscle: 'cardio',
    secondaryMuscles: ['calves', 'shoulders'],
    equipment: '有氧',
    type: 'cardio',
    defaultSets: 4,
    defaultReps: 2,
    defaultWeight: 0,
    cue: '大臂贴身仅用手腕摇绳，前脚掌轻盈着地减少膝踝冲击。',
  },
  {
    id: 'burpee-flow',
    name: '波比跳·控制版',
    enName: 'Controlled Burpee Flow',
    muscle: 'cardio',
    secondaryMuscles: ['chest', 'quads', 'core'],
    equipment: '自重',
    type: 'cardio',
    defaultSets: 4,
    defaultReps: 12,
    defaultWeight: 0,
    cue: '支撑位收紧腹部不塌腰，落地屈膝缓冲，重节奏流畅胜于盲目求快。',
  },
];

export const EXERCISE_MAP = Object.fromEntries(EXERCISES.map((ex) => [ex.id, ex]));

export function getExerciseById(id) {
  return EXERCISE_MAP[id] || null;
}

export const DEFAULT_TEMPLATES = [
  {
    id: 'push-upper',
    name: '推日·上肢线条',
    subtitle: '胸肩三头立体塑形，兼顾上肢推举力量进阶',
    focus: '上肢推力',
    estimatedMin: 48,
    accent: 'vermilion',
    isDefault: true,
    exercises: [
      { exerciseId: 'barbell-bench-press', targetSets: 4, targetReps: 8, targetWeight: 62.5, restSec: 120 },
      { exerciseId: 'incline-db-press', targetSets: 4, targetReps: 10, targetWeight: 22, restSec: 90 },
      { exerciseId: 'seated-db-press', targetSets: 3, targetReps: 10, targetWeight: 16, restSec: 90 },
      { exerciseId: 'db-lateral-raise', targetSets: 4, targetReps: 15, targetWeight: 8, restSec: 60 },
      { exerciseId: 'cable-chest-fly', targetSets: 3, targetReps: 12, targetWeight: 15, restSec: 60 },
      { exerciseId: 'cable-tricep-pushdown', targetSets: 3, targetReps: 12, targetWeight: 22.5, restSec: 60 },
    ],
  },
  {
    id: 'pull-back',
    name: '拉日·挺拔背影',
    subtitle: '唤醒背部宽度与肩后束，雕琢舒展挺拔体态',
    focus: '上肢拉力',
    estimatedMin: 45,
    accent: 'sage',
    isDefault: true,
    exercises: [
      { exerciseId: 'pull-up', targetSets: 4, targetReps: 8, targetWeight: 0, restSec: 120 },
      { exerciseId: 'barbell-row', targetSets: 4, targetReps: 10, targetWeight: 55, restSec: 90 },
      { exerciseId: 'lat-pulldown', targetSets: 3, targetReps: 10, targetWeight: 47.5, restSec: 90 },
      { exerciseId: 'seated-cable-row', targetSets: 3, targetReps: 12, targetWeight: 42.5, restSec: 75 },
      { exerciseId: 'cable-face-pull', targetSets: 3, targetReps: 15, targetWeight: 20, restSec: 60 },
      { exerciseId: 'incline-db-curl', targetSets: 3, targetReps: 12, targetWeight: 10, restSec: 60 },
    ],
  },
  {
    id: 'lower-glutes',
    name: '臀腿·力量根基',
    subtitle: '下肢复合动作奠定代谢基石，精细雕刻臀腿曲线',
    focus: '下肢力量',
    estimatedMin: 52,
    accent: 'vermilion',
    isDefault: true,
    exercises: [
      { exerciseId: 'barbell-back-squat', targetSets: 4, targetReps: 8, targetWeight: 77.5, restSec: 150 },
      { exerciseId: 'romanian-deadlift', targetSets: 4, targetReps: 10, targetWeight: 65, restSec: 120 },
      { exerciseId: 'barbell-hip-thrust', targetSets: 4, targetReps: 10, targetWeight: 85, restSec: 90 },
      { exerciseId: 'bulgarian-split-squat', targetSets: 3, targetReps: 10, targetWeight: 14, restSec: 75 },
      { exerciseId: 'lying-leg-curl', targetSets: 3, targetReps: 12, targetWeight: 35, restSec: 60 },
      { exerciseId: 'standing-calf-raise', targetSets: 4, targetReps: 15, targetWeight: 50, restSec: 60 },
    ],
  },
  {
    id: 'hiit-burn',
    name: '25min·高效燃脂',
    subtitle: '短时高能心肺脉冲，迅速点亮全天代谢状态',
    focus: '心肺燃脂',
    estimatedMin: 25,
    accent: 'vermilion',
    isDefault: true,
    exercises: [
      { exerciseId: 'rowing-intervals', targetSets: 5, targetReps: 2, targetWeight: 0, restSec: 60 },
      { exerciseId: 'assault-bike-hiit', targetSets: 6, targetReps: 1, targetWeight: 0, restSec: 45 },
      { exerciseId: 'burpee-flow', targetSets: 4, targetReps: 12, targetWeight: 0, restSec: 45 },
      { exerciseId: 'jump-rope', targetSets: 4, targetReps: 2, targetWeight: 0, restSec: 45 },
      { exerciseId: 'plank', targetSets: 2, targetReps: 60, targetWeight: 0, restSec: 45 },
    ],
  },
  {
    id: 'core-posture',
    name: '核心·体态雕塑',
    subtitle: '强化深层核心抗旋转与脊柱稳定，缓解久坐紧绷',
    focus: '核心稳定',
    estimatedMin: 30,
    accent: 'ochre',
    isDefault: true,
    exercises: [
      { exerciseId: 'dead-bug', targetSets: 3, targetReps: 12, targetWeight: 0, restSec: 45 },
      { exerciseId: 'plank', targetSets: 3, targetReps: 60, targetWeight: 0, restSec: 60 },
      { exerciseId: 'hanging-leg-raise', targetSets: 3, targetReps: 12, targetWeight: 0, restSec: 60 },
      { exerciseId: 'cable-woodchop', targetSets: 3, targetReps: 12, targetWeight: 15, restSec: 45 },
      { exerciseId: 'bird-dog', targetSets: 3, targetReps: 12, targetWeight: 0, restSec: 45 },
      { exerciseId: 'cable-face-pull', targetSets: 3, targetReps: 15, targetWeight: 17.5, restSec: 60 },
    ],
  },
  {
    id: 'mobility-flow',
    name: '主动恢复·柔韧伸展',
    subtitle: '温和打开胸椎与髋部，用轻盈恢复守护长期习惯',
    focus: '主动恢复',
    estimatedMin: 18,
    accent: 'sage',
    isDefault: true,
    exercises: [
      { exerciseId: 'thoracic-cat-cow', targetSets: 2, targetReps: 60, targetWeight: 0, restSec: 30 },
      { exerciseId: 'world-greatest-stretch', targetSets: 2, targetReps: 60, targetWeight: 0, restSec: 30 },
      { exerciseId: 'pigeon-hip-opener', targetSets: 2, targetReps: 60, targetWeight: 0, restSec: 30 },
      { exerciseId: 'glute-bridge', targetSets: 3, targetReps: 12, targetWeight: 0, restSec: 45 },
      { exerciseId: 'incline-treadmill-walk', targetSets: 1, targetReps: 15, targetWeight: 0, restSec: 0 },
    ],
  },
];

export const ACHIEVEMENTS = [
  {
    id: 'first-step',
    title: '初次启程',
    subtitle: '完成第 1 次训练记录，开启属于自己的运动节律',
    icon: 'sparkles',
    accent: 'vermilion',
    target: 1,
    unit: '次训练',
  },
  {
    id: 'three-day-rhythm',
    title: '三日成韵',
    subtitle: '连续保持 3 天以上运动或主动恢复节律',
    icon: 'flame',
    accent: 'vermilion',
    target: 3,
    unit: '天连胜',
  },
  {
    id: 'full-week-flow',
    title: '满周节奏',
    subtitle: '连续 7 天守护节律并达成单周运动目标',
    icon: 'calendar',
    accent: 'sage',
    target: 7,
    unit: '天连胜',
  },
  {
    id: 'shield-guardian',
    title: '零断连守护',
    subtitle: '善用主动恢复日倾听身体信号，不焦虑、不断连',
    icon: 'shield',
    accent: 'ochre',
    target: 2,
    unit: '次恢复打卡',
  },
  {
    id: 'pr-breaker',
    title: '突破自我 PR',
    subtitle: '在力量训练中打破个人最佳表现纪录',
    icon: 'trophy',
    accent: 'vermilion',
    target: 1,
    unit: '项 PR',
  },
  {
    id: 'tonnage-10k',
    title: '吨位里程碑 10,000kg',
    subtitle: '累计力量训练总容量突破 10,000 kg',
    icon: 'dumbbell',
    accent: 'vermilion',
    target: 10000,
    unit: 'kg',
  },
  {
    id: 'balanced-sculptor',
    title: '均衡雕塑家',
    subtitle: '累计训练覆盖 6 个以上不同核心肌群',
    icon: 'bolt',
    accent: 'sage',
    target: 6,
    unit: '个肌群',
  },
  {
    id: 'morning-keeper',
    title: '晨间自律者',
    subtitle: '在上午 10:00 前完成 5 次晨练打卡',
    icon: 'sun',
    accent: 'ochre',
    target: 5,
    unit: '次晨练',
  },
];

// ── Seed Data Generator (anchored to user's local today) ────────────────────

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function makeLocalISO(daysAgo, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function epley1RM(weight, reps) {
  if (!weight || weight <= 0 || !reps || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

function buildSeedWorkout({
  id,
  daysAgo,
  hour,
  minute,
  templateId,
  durationMin,
  rpe,
  mood,
  note,
  weightBump = 0,
  extraReps = 0,
  prs = [],
}) {
  const tpl = DEFAULT_TEMPLATES.find((t) => t.id === templateId) || DEFAULT_TEMPLATES[0];
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const dateKey = formatLocalDate(d);
  const startedAt = makeLocalISO(daysAgo, hour, minute);
  const finishedDate = new Date(new Date(startedAt).getTime() + durationMin * 60000);
  const finishedAt = finishedDate.toISOString();

  let totalVolumeKg = 0;
  let totalSets = 0;
  let totalReps = 0;
  const muscleSet = new Set();

  const exercises = tpl.exercises.map((item) => {
    const meta = EXERCISE_MAP[item.exerciseId];
    if (!meta) return null;
    muscleSet.add(meta.muscle);

    const sets = Array.from({ length: item.targetSets }, (_, idx) => {
      const baseWeight = item.targetWeight > 0 ? Math.max(2.5, item.targetWeight + weightBump) : 0;
      // Slight realistic taper on final set for heavy compounds
      const reps = Math.max(1, item.targetReps + extraReps - (idx === item.targetSets - 1 && item.targetSets >= 4 ? 1 : 0));
      const vol = meta.type === 'strength' && baseWeight > 0 ? baseWeight * reps : 0;
      totalVolumeKg += vol;
      totalSets += 1;
      totalReps += reps;
      const est = meta.type === 'strength' ? epley1RM(baseWeight, reps) : 0;
      return {
        id: `${id}-${item.exerciseId}-s${idx + 1}`,
        weight: baseWeight,
        reps,
        completed: true,
        isPR: false,
        est1RM: est,
        completedAt: finishedAt,
      };
    });

    return {
      exerciseId: meta.id,
      name: meta.name,
      enName: meta.enName,
      muscle: meta.muscle,
      secondaryMuscles: [...meta.secondaryMuscles],
      equipment: meta.equipment,
      type: meta.type,
      restSec: item.restSec,
      sets,
    };
  }).filter(Boolean);

  return {
    id,
    date: dateKey,
    startedAt,
    finishedAt,
    templateId: tpl.id,
    name: tpl.name,
    focus: tpl.focus,
    accent: tpl.accent,
    durationMin,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalSets,
    totalReps,
    rpe,
    mood,
    note,
    musclesWorked: Array.from(muscleSet),
    prs,
    exercises,
  };
}

export function createSeedData() {
  // Schedule anchored to local "today" (daysAgo = 0 is intentionally open for user's today check-in/workout!)
  // Recent 28 days include progressive overload + mindful rest days + active 9-day streak through yesterday.
  // Older days (daysAgo 30..78) populate the 12-week consistency heatmap and 8-week trends realistically.
  const workoutPlan = [
    // ── Recent 28 days (high detail, progressive overload) ──
    { daysAgo: 1, hour: 18, minute: 30, templateId: 'pull-back', durationMin: 46, rpe: 8, mood: 'focused', weightBump: 0, note: '背阔肌发力感非常清晰，划船控制稳步提升。' },
    { daysAgo: 2, hour: 19, minute: 10, templateId: 'lower-glutes', durationMin: 54, rpe: 8, mood: 'proud', weightBump: 2.5, note: '深蹲 80kg 与臀推 87.5kg 均刷新个人纪录！' },
    // daysAgo: 3 -> mindful rest day
    { daysAgo: 4, hour: 8, minute: 15, templateId: 'push-upper', durationMin: 49, rpe: 8, mood: 'energized', weightBump: 0, note: '晨间状态极佳，卧推 62.5kg 全程节奏稳定。' },
    { daysAgo: 5, hour: 18, minute: 45, templateId: 'core-posture', durationMin: 31, rpe: 6, mood: 'calm', weightBump: 0, note: '专注深层核心稳定，做完肩颈明显轻盈。' },
    { daysAgo: 6, hour: 9, minute: 0, templateId: 'hiit-burn', durationMin: 26, rpe: 8, mood: 'energized', weightBump: 0, note: '周末上午高效燃脂，划船间歇配速更稳。' },
    // daysAgo: 7 -> mindful rest day
    { daysAgo: 8, hour: 19, minute: 0, templateId: 'pull-back', durationMin: 44, rpe: 7, mood: 'focused', weightBump: -2.5, note: '高位下拉离心放慢，背部泵感很好。' },
    { daysAgo: 9, hour: 18, minute: 20, templateId: 'lower-glutes', durationMin: 50, rpe: 8, mood: 'focused', weightBump: 0, note: '罗马尼亚硬拉腘绳肌牵拉感准确。' },
    // daysAgo: 10 -> missed day (earlier week, shows realistic rhythm)
    { daysAgo: 11, hour: 8, minute: 25, templateId: 'push-upper', durationMin: 47, rpe: 7, mood: 'energized', weightBump: -2.5, note: '上斜哑铃推举找回肩胛稳定感。' },
    { daysAgo: 12, hour: 20, minute: 0, templateId: 'mobility-flow', durationMin: 20, rpe: 4, mood: 'calm', weightBump: 0, note: '工作较忙，用 20 分钟柔韧伸展保持律动。' },
    { daysAgo: 14, hour: 18, minute: 40, templateId: 'pull-back', durationMin: 45, rpe: 7, mood: 'focused', weightBump: -2.5, note: '引体向上最后一组咬牙完成。' },
    { daysAgo: 15, hour: 19, minute: 5, templateId: 'lower-glutes', durationMin: 51, rpe: 8, mood: 'energized', weightBump: -2.5, note: '保加利亚分腿蹲心率拉满。' },
    // daysAgo: 16 -> mindful rest day
    { daysAgo: 17, hour: 18, minute: 30, templateId: 'push-upper', durationMin: 46, rpe: 7, mood: 'calm', weightBump: -5, note: '稳扎稳打积累推举容量。' },
    { daysAgo: 19, hour: 19, minute: 15, templateId: 'hiit-burn', durationMin: 25, rpe: 8, mood: 'energized', weightBump: 0, note: '晚间 25 分钟心肺释放压力。' },
    { daysAgo: 21, hour: 10, minute: 10, templateId: 'pull-back', durationMin: 43, rpe: 7, mood: 'calm', weightBump: -5, note: '周末规律拉力训练，肩后束发力明显。' },
    { daysAgo: 22, hour: 18, minute: 50, templateId: 'lower-glutes', durationMin: 49, rpe: 7, mood: 'focused', weightBump: -5, note: '夯实深蹲动作模式，下蹲深度一致。' },
    { daysAgo: 24, hour: 18, minute: 30, templateId: 'push-upper', durationMin: 45, rpe: 7, mood: 'focused', weightBump: -7.5, note: '开启新一轮渐进超负荷周期。' },
    { daysAgo: 26, hour: 19, minute: 20, templateId: 'core-posture', durationMin: 29, rpe: 6, mood: 'calm', weightBump: 0, note: '平板支撑稳定完成三组 60 秒。' },
    { daysAgo: 28, hour: 18, minute: 35, templateId: 'pull-back', durationMin: 44, rpe: 7, mood: 'energized', weightBump: -7.5, note: '背部发力节奏越来越自然。' },

    // ── Weeks 5–11 history (populates 12-week heatmap & 8-week trend charts) ──
    { daysAgo: 30, hour: 18, minute: 30, templateId: 'lower-glutes', durationMin: 48, rpe: 7, mood: 'focused', weightBump: -7.5, note: '腿部稳步进阶。' },
    { daysAgo: 32, hour: 19, minute: 0, templateId: 'push-upper', durationMin: 44, rpe: 7, mood: 'calm', weightBump: -7.5, note: '推日完成度高。' },
    { daysAgo: 34, hour: 18, minute: 45, templateId: 'hiit-burn', durationMin: 24, rpe: 8, mood: 'energized', weightBump: 0, note: '燃脂间歇打卡。' },
    { daysAgo: 36, hour: 19, minute: 10, templateId: 'pull-back', durationMin: 42, rpe: 7, mood: 'calm', weightBump: -7.5, note: '稳态拉力训练。' },
    { daysAgo: 38, hour: 18, minute: 20, templateId: 'lower-glutes', durationMin: 47, rpe: 7, mood: 'focused', weightBump: -10, note: '下肢基础容量积累。' },
    { daysAgo: 40, hour: 19, minute: 0, templateId: 'core-posture', durationMin: 28, rpe: 6, mood: 'calm', weightBump: 0, note: '核心与呼吸调整。' },
    { daysAgo: 42, hour: 18, minute: 30, templateId: 'push-upper', durationMin: 43, rpe: 7, mood: 'energized', weightBump: -10, note: '卧推发力更集中。' },
    { daysAgo: 45, hour: 19, minute: 15, templateId: 'pull-back', durationMin: 41, rpe: 7, mood: 'calm', weightBump: -10, note: '改善久坐背紧。' },
    { daysAgo: 47, hour: 18, minute: 40, templateId: 'lower-glutes', durationMin: 46, rpe: 7, mood: 'focused', weightBump: -10, note: '保持下肢频率。' },
    { daysAgo: 49, hour: 10, minute: 30, templateId: 'mobility-flow', durationMin: 19, rpe: 4, mood: 'calm', weightBump: 0, note: '周末拉伸恢复。' },
    { daysAgo: 52, hour: 18, minute: 30, templateId: 'push-upper', durationMin: 42, rpe: 7, mood: 'focused', weightBump: -10, note: '规律上肢推举。' },
    { daysAgo: 54, hour: 19, minute: 0, templateId: 'hiit-burn', durationMin: 25, rpe: 8, mood: 'energized', weightBump: 0, note: '有氧心肺保持活力。' },
    { daysAgo: 57, hour: 18, minute: 35, templateId: 'pull-back', durationMin: 40, rpe: 7, mood: 'calm', weightBump: -10, note: '背部肌群激活。' },
    { daysAgo: 60, hour: 19, minute: 0, templateId: 'lower-glutes', durationMin: 45, rpe: 7, mood: 'focused', weightBump: -12.5, note: '逐步找回力量感。' },
    { daysAgo: 63, hour: 18, minute: 30, templateId: 'core-posture', durationMin: 27, rpe: 6, mood: 'calm', weightBump: 0, note: '核心日常雕刻。' },
    { daysAgo: 66, hour: 18, minute: 45, templateId: 'push-upper', durationMin: 40, rpe: 7, mood: 'energized', weightBump: -12.5, note: '建立每周三至四练节律。' },
    { daysAgo: 70, hour: 19, minute: 0, templateId: 'pull-back', durationMin: 39, rpe: 6, mood: 'calm', weightBump: -12.5, note: '温和重启力量训练。' },
    { daysAgo: 74, hour: 18, minute: 30, templateId: 'mobility-flow', durationMin: 18, rpe: 4, mood: 'calm', weightBump: 0, note: '用拉伸开启律动习惯。' },
  ];

  // Build workouts chronologically (oldest -> newest) so we can mark true historical PRs
  const sortedAsc = [...workoutPlan].sort((a, b) => b.daysAgo - a.daysAgo);
  const best1RMByEx = {};
  const workoutsAsc = sortedAsc.map((plan, index) => {
    const workout = buildSeedWorkout({
      id: `seed-w-${String(index + 1).padStart(3, '0')}`,
      ...plan,
    });
    const sessionPRs = [];
    for (const ex of workout.exercises) {
      if (ex.type !== 'strength') continue;
      let bestSet = null;
      for (const s of ex.sets) {
        if (s.weight > 0 && s.reps > 0) {
          if (!bestSet || s.est1RM > bestSet.est1RM) bestSet = s;
        }
      }
      if (bestSet) {
        const prev = best1RMByEx[ex.exerciseId] || 0;
        if (prev > 0 && bestSet.est1RM > prev) {
          bestSet.isPR = true;
          sessionPRs.push({
            exerciseId: ex.exerciseId,
            exerciseName: ex.name,
            weight: bestSet.weight,
            reps: bestSet.reps,
            est1RM: bestSet.est1RM,
            prevBest1RM: prev,
          });
        }
        if (bestSet.est1RM > prev) {
          best1RMByEx[ex.exerciseId] = bestSet.est1RM;
        }
      }
    }
    workout.prs = sessionPRs;
    return workout;
  });

  // Store newest-first
  const workouts = workoutsAsc.reverse();

  // Build checkIns map from workouts + mindful rest days
  const checkIns = {};
  for (const w of workouts) {
    checkIns[w.date] = {
      date: w.date,
      type: 'workout',
      mood: w.mood,
      energy: w.rpe >= 8 ? 4 : 5,
      note: w.note,
      workoutId: w.id,
      createdAt: w.finishedAt,
    };
  }

  const mindfulRestDays = [
    { daysAgo: 3, mood: 'calm', energy: 3, note: '主动恢复日：晚间轻度散步 25 分钟，给下肢充分修复空间。' },
    { daysAgo: 7, mood: 'calm', energy: 4, note: '主动恢复日：泡沫轴放松与早睡，以节奏代替硬扛。' },
    { daysAgo: 16, mood: 'calm', energy: 3, note: '主动恢复日：倾听身体状态，拉伸肩颈 15 分钟。' },
    { daysAgo: 25, mood: 'calm', energy: 3, note: '主动恢复日：温和补眠与补水，为下一轮训练蓄力。' },
    { daysAgo: 35, mood: 'calm', energy: 4, note: '主动恢复日：轻度瑜伽舒展。' },
  ];

  for (const r of mindfulRestDays) {
    const d = new Date();
    d.setDate(d.getDate() - r.daysAgo);
    const key = formatLocalDate(d);
    if (!checkIns[key]) {
      checkIns[key] = {
        date: key,
        type: 'rest',
        mood: r.mood,
        energy: r.energy,
        note: r.note,
        workoutId: null,
        createdAt: makeLocalISO(r.daysAgo, 21, 0),
      };
    }
  }

  return {
    version: 1,
    settings: {
      weeklyGoal: 4,
      theme: 'light',
      userName: '林屿',
      unit: 'kg',
      soundEnabled: true,
    },
    templates: DEFAULT_TEMPLATES.map((t) => ({
      ...t,
      exercises: t.exercises.map((e) => ({ ...e })),
    })),
    workouts,
    checkIns,
    activeWorkout: null,
    unlockedAchievements: {},
  };
}
