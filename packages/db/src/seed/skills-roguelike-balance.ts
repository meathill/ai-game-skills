import type { SkillDefinition } from '@aigameskills/skills-spec';

export const ROGUELIKE_AND_BALANCE_SKILLS: SkillDefinition[] = [
  {
    id: 'sk_roguelike_dungeon_architect',
    slug: 'roguelike-dungeon-architect',
    category: 'roguelike',
    status: 'published',
    version: '1.4.0',
    engines: ['godot4', 'unity', 'phaser', 'universal'],
    modalities: ['code', 'text'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 8 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: 2,
    installCount: 2180,
    translations: {
      en: {
        locale: 'en',
        title: 'Roguelike BSP Dungeon & Spire DAG Architect',
        summary:
          'Deterministic Mulberry32/SplitMix PRNG room graphs, WFC tile solvers, and anti-crossing Spire act maps.',
        skillMarkdown: `## Non-Negotiable ProcGen Invariants
1. **Never Call \`Math.random()\`**: Inject a serializable seeded PRNG (\`mulberry32(seed)\`) partitioned into independent sub-streams (\`mapRng\`, \`lootRng\`, \`enemyRng\`) so opening a chest never mutates next floor layout!
2. **Pacing Constraints on DAG Maps**:
   - Floor 1 is always \`Combat\`; Floor mid-act has guaranteed \`Treasure\`; Pre-Boss floor is always \`Rest/Campfire\`.
   - Enforce zero edge crossings between adjacent columns \`(x1 < x2) => (nextX1 <= nextX2)\` and forbid back-to-back Elite/Rest rooms unless relic-overridden.
3. **Connectivity Proof**: Run BFS flood-fill from spawn to exit + every key/shop room; reject or carve fallback corridors before returning the level.`,
        playgroundPromptTemplate:
          'Generate clean TypeScript procedural map code using a deterministic seeded PRNG (no Math.random) plus an ASCII preview output for: {{input}}',
        playgroundInputLabel: 'Dungeon Topology & Pacing Rules',
        playgroundDefaultInput:
          '12-row Slay-the-Spire style 4-lane act map with guaranteed mid-act vault and zero crossing edges',
        seoTitle: 'Roguelike Map & Dungeon Generation AI Skill - AI Game Skills',
        seoDescription:
          'Seeded BSP dungeons, Wave Function Collapse, and Spire DAG map algorithms.',
      },
      zh: {
        locale: 'zh',
        title: '肉鸽地牢与杀戮尖塔式 DAG 地图架构师',
        summary:
          '内置分流确定性随机种子（Seeded PRNG）、防交叉边节点路线图、BSP/WFC 地牢生成与连通性自检。',
        skillMarkdown: `## 肉鸽地图三大工程铁律
1. **严禁裸调 \`Math.random()\`**：所有生成必须接收可序列化种子并按子系统派生独立随机流（\`mapRng\`、\`lootRng\`、\`shopRng\`），保证每日挑战同一种子无论玩家以何顺序开箱，下一层地形 100% 一致！
2. **杀戮尖塔式路线图约束**：
   - 严禁相邻层连线交叉（若 \`colA < colB\`，下一层目标列必须满足 \`targetA <= targetB\`）；
   - 硬编码心流锚点：第 1 层必为普通战斗、中层必出宝箱、Boss 前一层必为篝火休整，且精英房与商店不连续扎堆。
3. **BFS 死路兜底检验**：返回地图前必须跑一次从起点到出口与关键钥匙房的洪水填充（Flood-Fill），未连通区域自动打通走廊或重摇子种子。`,
        playgroundPromptTemplate:
          '请使用确定性伪随机种子（严禁 Math.random）编写完整的 TypeScript 地图生成函数并附带 ASCII 地图拓扑示例，需求：{{input}}',
        playgroundInputLabel: '地牢拓扑类型与心流节奏约束',
        playgroundDefaultInput:
          '12 层 4 车道杀戮尖塔式章节路线图，禁止连线交叉，第 6 层保底遗物宝库，Boss 前固定篝火',
        seoTitle: 'Roguelike 肉鸽地图生成算法 AI Skill - AI Game Skills',
        seoDescription: '确定性种子 BSP 地牢、WFC 波函数坍缩与尖塔式节点地图生成架构。',
      },
    },
    files: [
      {
        path: 'references/seeded-prng.ts',
        kind: 'reference',
        content: `export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return function nextRandom(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
`,
      },
    ],
  },
  {
    id: 'sk_loot_affix_generator',
    slug: 'loot-affix-generator',
    category: 'roguelike',
    status: 'published',
    version: '1.1.2',
    engines: ['godot4', 'unity', 'unreal', 'universal'],
    modalities: ['code', 'text'],
    stats: { tokenEfficiency: 9, autonomy: 8, complexity: 7 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: null,
    installCount: 980,
    translations: {
      en: {
        locale: 'en',
        title: 'ARPG Loot Pool & Synergy Affix Architect',
        summary:
          'Design weighted Prefix/Suffix tables, item-level gates, exclusion groups, and build-defining uniques.',
        skillMarkdown: `## Affix Pool Architecture
1. **Separate Prefixes (Raw Stats/Defense) & Suffixes (Utility/Procs/Resists)**: Max 3 prefixes + 3 suffixes on Rare items prevents pure-DPS stat inflation while forcing meaningful defensive trade-offs.
2. **Tag-Driven Exclusion Groups**: Every affix declares \`modGroup\` (cannot roll two life-leech tiers) and \`requiredItemTags\` (e.g. \`['weapon', 'melee']\`).
3. **Pity Escalation (PRD)**: Track non-legendary drops per player state and escalate legendary weight smoothly instead of pure memoryless Bernoulli rolls.`,
        playgroundPromptTemplate:
          'Design a typed JSON schema + weighted loot roller with ilvl gates, exclusion groups, and 6 build-defining synergy affixes for: {{input}}',
        playgroundInputLabel: 'Game Setting & Core Build Archetypes',
        playgroundDefaultInput:
          'Bio-punk roguelike shooter with Acid DoT, Drone Swarm, and Overheat Crit builds',
        seoTitle: 'ARPG Loot & Affix System AI Skill - AI Game Skills',
        seoDescription:
          'Build Diablo/PoE style affix pools, ilvl tiers, and pseudo-random pity drops.',
      },
      zh: {
        locale: 'zh',
        title: '暗黑流派词缀池与伪随机保底掉落器',
        summary:
          '构建前后缀分离池、物品等级（ilvl）门槛、词条互斥组、流派联动传奇特效与渐进保底算法。',
        skillMarkdown: `## 装备与遗物词缀池设计准则
1. **前后缀职责隔离**：前缀承载基础数值与生存（攻击点伤、护盾上限），后缀承载机制与抗性（暴击触发、冷却缩减、元素穿透），避免全攻击词条导致后期秒杀失衡。
2. **互斥组（modGroup）与物品标签过滤**：同组不同阶（T1~T5）词缀抽中即锁定该互斥组；远程武器绝不污染近战顺劈词条。
3. **渐进式保底（PRD）替代纯看脸**：稀有遗物连续未出时按斜率递增权重，出货瞬间归零，消灭极端非酋挫败感。`,
        playgroundPromptTemplate:
          '请设计带 TypeScript 类型定义的前后缀词缀池、ilvl 权重表、互斥锁及 6 条具备流派质变联动的传奇词条，题材：{{input}}',
        playgroundInputLabel: '世界观与核心构筑流派（Build）',
        playgroundDefaultInput: '生化朋克俯视角射击肉鸽：强酸叠毒流、自爆无人机海流、过热暴击流',
        seoTitle: '暗黑词缀池与掉落保底系统 AI Skill - AI Game Skills',
        seoDescription: '设计高重玩性的 ARPG/肉鸽词缀权重表与流派构筑联动规则。',
      },
    },
    files: [],
  },
  {
    id: 'sk_combat_formula_balancer',
    slug: 'combat-formula-balancer',
    category: 'balance',
    status: 'published',
    version: '1.5.0',
    engines: ['universal', 'godot4', 'unity', 'unreal'],
    modalities: ['code', 'text'],
    stats: { tokenEfficiency: 10, autonomy: 9, complexity: 9 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: 3,
    installCount: 1890,
    translations: {
      en: {
        locale: 'en',
        title: 'Combat Math & Monte Carlo TTK Balancer',
        summary:
          'Select damage/armor formulas, anchor Time-to-Kill (TTK) curves, and run 10,000-bout balance simulations.',
        skillMarkdown: `## Choosing the Right Damage Formula
- **Tactical / Fire Emblem (\`ATK - DEF\`)**: Every +1 stat matters hugely, but \`DEF >= ATK\` causes 0-damage walls. Always clamp minimum chip damage (\`max(1, round(ATK * 0.05))\`) and keep numbers small (\`10..60\`).
- **ARPG / MOBA Hyperbolic Armor (\`ATK * K / (K + DEF)\`)**: Linear Effective HP (EHP)! Each \`+K\` armor adds +100% base HP worth of survivability with zero immunity cap bugs.
- **Anchor Everything to TTK (Time-to-Kill)**: Never guess HP and ATK independently. Define target TTK first (e.g., fodder dies in \`2.2s\` / 3 hits; elite in \`12s\`; boss in \`75s\`), compute baseline DPS per level, and derive \`EnemyHP = TargetDPS * TargetTTK\`.`,
        playgroundPromptTemplate:
          'Design the damage/mitigation math, level 1-20 EHP & TTK progression table, and a self-contained Node.js Monte Carlo simulation script to detect overpowered outliers for: {{input}}',
        playgroundInputLabel: 'Combat Genre & Desired TTK Pacing',
        playgroundDefaultInput:
          'Turn-based party dungeon crawler: trash fights last 3 rounds, boss fights 10 rounds, armor + elemental resist',
        seoTitle: 'Game Combat Math & Monte Carlo Balance AI Skill - AI Game Skills',
        seoDescription:
          'Design hyperbolic armor curves, TTK tables, and automated combat simulations.',
      },
      zh: {
        locale: 'zh',
        title: '战斗数值公式与万次蒙特卡洛仿真器',
        summary:
          '科学选型减法/双曲线护甲公式，以击杀耗时（TTK）反推成长曲线，并用万场自动对局抓出超模流派。',
        skillMarkdown: `## 数值策划底层方法论
1. **切忌拍脑袋填攻击和血量——先锁死 TTK（击杀耗时/回合数）**：
   - 先定义心流体验锚点（例如杂兵 3 刀 \`2.0s\`、精英 \`12s\`、章节 Boss \`75s\`），固定玩家每级标准 DPS 成长率后，由 \`怪物生命 = 标准DPS × 目标TTK\` 自动推导全表！
2. **护甲公式避坑指南**：
   - 战棋小数值首选**保底减法** \`max(1, ATK - DEF)\`，颗粒感极强；
   - 刷宝/动作大数值首选**双曲线减伤** \`Damage = ATK * K / (K + Armor)\`：每增加 \`K\` 点护甲恒定提升 100% 等效生命（EHP），绝不会出现减伤叠满 100% 无敌的崩盘 Bug！
3. **蒙特卡洛对局仿真**：每次新增暴击/流血/闪避机制后，跑 10,000 次无头（Headless）仿真检验胜率中位数与 P99 极端秒杀率。`,
        playgroundPromptTemplate:
          '请推导完整的伤害/护甲/暴击期望公式、1-20 级标准数值与 TTK 对照表，并给出一段可直接用 Node.js 运行的蒙特卡洛万次战斗仿真脚本，目标品类：{{input}}',
        playgroundInputLabel: '战斗品类与期望击杀节奏（TTK）',
        playgroundDefaultInput:
          '4 人小队回合制地牢 RPG：小怪 3 回合解决，Boss 战 10 回合，含护甲破甲与元素抗性',
        seoTitle: '游戏数值策划与战斗仿真平衡 AI Skill - AI Game Skills',
        seoDescription: '基于 EHP 等效生命、TTK 反推与蒙特卡洛仿真的游戏数值平衡技能。',
      },
    },
    files: [],
  },
  {
    id: 'sk_idle_economy_curve',
    slug: 'idle-economy-curve',
    category: 'balance',
    status: 'published',
    version: '1.0.4',
    engines: ['universal', 'godot4', 'unity', 'phaser'],
    modalities: ['code', 'text'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 8 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: null,
    installCount: 740,
    translations: {
      en: {
        locale: 'en',
        title: 'Idle & Meta-Progression Economy Pacer',
        summary:
          'Model exponential cost bases (`1.07..1.15^n`), milestone multipliers, prestige soft-caps, and grindwall detectors.',
        skillMarkdown: `## Exponential vs Polynomial Harmony
- Upgrade cost grows exponentially: \`Cost(n) = BaseCost * r^n\` (typical \`r = 1.07\` to \`1.15\`).
- Raw generator output grows linearly \`Output(n) = BaseOut * n\`, punctuated every \`25 / 50 / 100\` levels by \`x2\` or \`x4\` milestone spikes that create "breakthrough" excitement right as payback time stretches!
- **Prestige Currency**: Use cube-root or square-root of lifetime earnings \`floor((lifetimeGold / 1e12) ^ 0.5)\` so players feel clear diminishing returns signaling "time to ascend".`,
        playgroundPromptTemplate:
          'Model a 5-tier generator economy (base cost, growth exponent r, milestone multipliers, prestige formula, and minute-by-minute payback time simulation) for: {{input}}',
        playgroundInputLabel: 'Idle / Meta-Progression Theme & Session Length',
        playgroundDefaultInput:
          'Cozy dwarven forge incremental game targeting 45-minute first prestige loop',
        seoTitle: 'Idle Game Economy & Progression Curve AI Skill - AI Game Skills',
        seoDescription: 'Balance exponential upgrade costs, payback times, and prestige loops.',
      },
      zh: {
        locale: 'zh',
        title: '放置养成与局外经济曲线调优器',
        summary:
          '建模指数升级成本与里程碑倍率阶跃、转生收益边际递减公式，自动扫描卡关断档（Grindwall）。',
        skillMarkdown: `## 放置与肉鸽局外养成核心数学模型
1. **指数成本 + 阶梯暴涨反馈**：单级成本 \`Cost(n) = C0 * r^n\`（常用 \`r = 1.07 ~ 1.15\`），基础产出线性增长，但在 \`Lv.10 / 25 / 50 / 100\` 设置 \`x2 ~ x4\` 质变倍率，制造「憋一波大的瞬间爽感」。
2. **回本周期（Payback Time）监控**：用脚本模拟最优购买路径，若相邻两次可负担升级间隔超过设定阈值（如首局 > 180 秒无事可点），自动标红为死卡点！`,
        playgroundPromptTemplate:
          '请设计包含 5 阶产出建筑的完整经济参数表（初始成本、底数 r、里程碑质变倍率、转生声望公式）及分钟级回本时长模拟代码，题材：{{input}}',
        playgroundInputLabel: '放置/局外养成题材与首轮循环目标时长',
        playgroundDefaultInput: '矮人地下铁匠铺放置游戏，首轮转生心流时长控制在 45 分钟',
        seoTitle: '放置游戏数值曲线与卡点检测 AI Skill - AI Game Skills',
        seoDescription: '精确调优指数经济模型、回本时长曲线与转生重置循环。',
      },
    },
    files: [],
  },
];
