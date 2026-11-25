import type { SkillDefinition } from '@aigameskills/skills-spec';

export const NARRATIVE_AND_ENGINE_SKILLS: SkillDefinition[] = [
  {
    id: 'sk_detective_clue_graph',
    slug: 'detective-clue-graph',
    category: 'narrative',
    status: 'published',
    version: '1.3.0',
    engines: ['ink', 'twine', 'godot4', 'unity', 'universal'],
    modalities: ['text', 'code'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 9 },
    playgroundCostMana: 6,
    playgroundModelClass: 'llm',
    featuredRank: 6,
    installCount: 1540,
    translations: {
      en: {
        locale: 'en',
        title: 'Detective Mystery Clue Graph & Anti-Softlock Engine',
        summary:
          'Architect Ace Attorney / Golden Idol deduction webs, contradiction locks, and Three-Clue-Rule reachability proofs.',
        skillMarkdown: `## Solving the #1 Mystery Text-Adventure Failure: Softlocks & Pixel-Hunting
1. **Work Backwards from Culprit Truths**: Model every deduction node as a boolean logic gate over atomic \`EvidenceId\`s (\`contradiction(Statement_B3, Autopsy_Time)\` -> unlocks \`Topic_SecretPassage\`).
2. **Enforce the Three-Clue Rule**: Every mandatory bottleneck revelation MUST have at least 2 independent discovery paths (e.g., forensic inspection OR overheard tavern rumor OR picking a desk lock) unless inside a closed courtroom cross-examination with infinite retries.
3. **Automated Reachability Proof**: Run symbolic state-space search over the clue DAG to guarantee no dialogue choice permanently hides a required clue!`,
        playgroundPromptTemplate:
          'Design a structured detective case architecture (suspect alibis, atomic evidence table, contradiction pairs, deduction DAG, and anti-softlock reachability check) for: {{input}}',
        playgroundInputLabel: 'Murder / Mystery Premise & Setting',
        playgroundDefaultInput:
          'Locked-room poisoning aboard a 1920s airship crossing the Arctic during a solar storm',
        seoTitle: 'Detective Mystery Text Adventure Architecture AI Skill - AI Game Skills',
        seoDescription:
          'Design contradiction-driven mystery games and verify zero narrative softlocks.',
      },
      zh: {
        locale: 'zh',
        title: '推理悬疑文字冒险：线索图谱与防卡关架构',
        summary:
          '面向逆转裁判/金偶像/奥伯拉丁式推理游戏，构建证词矛盾锁、三线索法则冗余与可达性静态验证器。',
        skillMarkdown: `## 推理细分赛道核心架构（彻底消灭卡死与盲目乱点）
1. **真相逆推有向图（Deduction DAG）**：严禁写成线性流水账剧本！先定义核心诡计真相节点，再向下拆解为原子证物（\`Evidence\`）与证词（\`Testimony\`）的矛盾配对 \`Contradict(证词#4, 怀表停摆时间) => 解锁新追问\`。
2. **三线索冗余法则（Three-Clue Rule）**：任何推进主线必经的核心结论，在探索阶段必须提供至少 2~3 条独立获取途径（现场勘验 / 套话目击者 / 搜查账本），杜绝漏点一个像素导致全盘死档。
3. **防死锁自动巡检**：将所有分支选项与证物前置条件编译为状态图，自动检测是否存在任何选择序列导致关键证物永久不可达。`,
        playgroundPromptTemplate:
          '请设计完整的推理案件底层结构（嫌疑人不在场证明表、原子证物清单、核心证词矛盾对、推导解锁 DAG 图及防死锁校验规则），案件设定：{{input}}',
        playgroundInputLabel: '案件谜面与舞台背景',
        playgroundDefaultInput: '1920 年代飞越北极磁暴区的蒸汽飞艇密室毒杀案',
        seoTitle: '推理文字冒险游戏线索图谱架构 AI Skill - AI Game Skills',
        seoDescription: '构建逆转裁判与金偶像式矛盾推理系统，静态验证零死档卡关。',
      },
    },
    files: [],
  },
  {
    id: 'sk_crpg_dialogue_skillcheck',
    slug: 'crpg-dialogue-skillcheck',
    category: 'narrative',
    status: 'published',
    version: '1.2.0',
    engines: ['ink', 'godot4', 'unity', 'universal'],
    modalities: ['text', 'code'],
    stats: { tokenEfficiency: 9, autonomy: 8, complexity: 8 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: null,
    installCount: 1120,
    translations: {
      en: {
        locale: 'en',
        title: 'Disco-Style CRPG Passive Voices & Fail-Forward Checks',
        summary:
          'Write multi-voice internal skill interjections, white/red dice checks, and hilarious fail-forward branches in Ink.',
        skillMarkdown: `## CRPG Dialogue Engineering Principles
1. **Passive Skill Interjections**: Treat player attributes (\`LOGIC\`, \`EMPATHY\`, \`PARANOIA\`, \`STREETWISE\`) as competing inner voices with threshold gates (\`[EMPATHY >= 6]\`). High stats can ALSO mislead when overconfident!
2. **Fail-Forward Red Checks**: A failed check must NEVER just print "Failed, try something else." Failing a composure roll should cause an unforgettable scene that opens an alternate messy route forward.
3. **White Checks Re-open on Context**: Track dynamic modifiers (\`+2 learned suspect owes gambling debt\`) that unlock retryable White Checks.`,
        playgroundPromptTemplate:
          'Write a playable Ink / structured JSON CRPG dialogue scene featuring 3 competing passive inner-voice interjections, 1 re-openable White Check, and 1 dramatic Fail-Forward Red Check for: {{input}}',
        playgroundInputLabel: 'Interrogation / Encounter Scene',
        playgroundDefaultInput:
          'Bribing or bluffing a superstitious dockmaster guarding a quarantined ghost ship',
        seoTitle: 'CRPG Skill Check & Ink Dialogue AI Skill - AI Game Skills',
        seoDescription:
          'Write Disco Elysium style passive voice checks and fail-forward Ink scripts.',
      },
      zh: {
        locale: 'zh',
        title: '极乐迪斯科式 CRPG 内心戏检定与失败推进剧本器',
        summary:
          '将角色属性转化为会插话争吵的内心人格，设计可重开白检定、戏剧性「失败仍推进」红检定与标准 Ink 脚本。',
        skillMarkdown: `## CRPG 叙事设计精髓
1. **被动人格插话（Passive Interjections）**：把冷冰冰的属性点（\`逻辑\`、\`共情\`、\`多疑\`、\`江湖老手\`）变成会在对话间隙主动插嘴的内心声音；属性过高甚至会因过度脑补带偏玩家！
2. **失败向前推进（Fail-Forward）**：严禁检定失败只弹一句「说服失败」！红检定失败必须触发更荒诞、更有张力的代价分支（如当场失态踢翻火盆，却意外烧出暗格密信）。`,
        playgroundPromptTemplate:
          '请创作一段结构严谨的 Ink / JSON 交互对话剧本，包含至少 3 种内心属性被动插话、1 个受线索加成的白检定与 1 个精彩的「失败仍推进」红检定分支，场景：{{input}}',
        playgroundInputLabel: '交涉或对峙场景设定',
        playgroundDefaultInput: '在浓雾码头试图忽悠或贿赂极度迷信的老港务长放行一艘被隔离的幽灵船',
        seoTitle: '极乐迪斯科式 CRPG 对话检定架构 AI Skill - AI Game Skills',
        seoDescription: '编写带被动人格插话、白/红骰子检定与失败推进机制的 CRPG 剧本。',
      },
    },
    files: [],
  },
  {
    id: 'sk_survival_text_mud',
    slug: 'survival-text-mud',
    category: 'narrative',
    status: 'published',
    version: '1.1.0',
    engines: ['twine', 'ink', 'phaser', 'godot4', 'universal'],
    modalities: ['code', 'text'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 7 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: null,
    installCount: 790,
    translations: {
      en: {
        locale: 'en',
        title: 'Storylet Deck & Survival Text-RPG Scheduler',
        summary:
          'Build Fallen London / Reigns / Lifeline quality-based narrative (QBN) storylet decks with cooldowns and crisis arcs.',
        skillMarkdown: `## Quality-Based Narrative (Storylet) Architecture
Instead of exponentially branching trees that explode at depth 12, store narrative beats as modular **Storylets** gated by player state qualities (\`fuel < 20 && sanity < 40 && !seen_mutiny_recently\`):
- **Urgency Tiers**: \`Crisis\` storylets preempt normal exploration draws immediately when a stat hits zero (triggering affliction/scar opportunities rather than instant Game Over).
- **Deck Hygiene**: Attach \`cooldownTurns\` and \`maxFires\` per card so repeats never break immersion.`,
        playgroundPromptTemplate:
          'Design a Quality-Based Narrative (QBN) storylet scheduler in TypeScript + 8 interconnected survival storylets (with preconditions, cooldowns, and crisis scar outcomes) for: {{input}}',
        playgroundInputLabel: 'Survival Text-Game Setting & Core Meters',
        playgroundDefaultInput:
          'Solo radio operator in a snowbound Siberian relay station managing Power, Warmth, Trust, and Signal Clarity',
        seoTitle: 'Quality-Based Narrative & Survival Text RPG AI Skill - AI Game Skills',
        seoDescription:
          'Architect Reigns and Fallen London style storylet decks without branching explosion.',
      },
      zh: {
        locale: 'zh',
        title: '生存类文字冒险：Storylet 状态叙事抽卡调度器',
        summary:
          '用基于状态品质（QBN）的模块化事件卡池替代指数爆炸分支树，涵盖冷却防重、San 值危机抢占与伤痕代偿。',
        skillMarkdown: `## 告别分支树指数爆炸：QBN（Quality-Based Narrative）架构
传统树状分支写到第 15 步需要 $2^{15}$ 个节点；改用《伦敦坠落》《王权》《生命线》同款 **Storylet 品质触发卡池**：
1. **前置条件过滤**：每张事件卡声明状态谓词（如 \`体温 < 30 && 信号塔已修复 && 距上次暴风雪 >= 6 回合\`）。
2. **危机卡优先抢占（Crisis Preemption）**：资源归零不直接粗暴弹 Game Over，而是强制插入「冻伤截肢 / 精神崩溃癔症」危机抉择卡，留下永久状态词条换取绝境翻盘空间。`,
        playgroundPromptTemplate:
          '请用 TypeScript 实现轻量化 QBN Storylet 抽卡调度器，并配套编写 8 张带状态前置条件、冷却回合与危机伤痕代偿的生存事件卡，题材：{{input}}',
        playgroundInputLabel: '生存文字冒险舞台与核心资源条',
        playgroundDefaultInput:
          '暴雪封山的西伯利亚无线电中继站独守员，管理电力、炉温、理智与电波清晰度',
        seoTitle: '生存文字冒险 Storylet 抽卡叙事架构 AI Skill - AI Game Skills',
        seoDescription: '构建《王权》《生命线》式高重玩性模块化事件池与危机状态机。',
      },
    },
    files: [],
  },
  {
    id: 'sk_godot4_gdscript_idioms',
    slug: 'godot4-gdscript-idioms',
    category: 'engines',
    status: 'published',
    version: '1.6.0',
    engines: ['godot4'],
    modalities: ['code'],
    stats: { tokenEfficiency: 10, autonomy: 9, complexity: 6 },
    playgroundCostMana: 4,
    playgroundModelClass: 'llm',
    featuredRank: 7,
    installCount: 2650,
    translations: {
      en: {
        locale: 'en',
        title: 'Godot 4.x Strict GDScript & Resource Architecture',
        summary:
          'Eliminate hallucinated Godot 3 APIs (`KinematicBody2D`, `yield`) and enforce typed signals, Custom Resources, and FSMs.',
        skillMarkdown: `## Hard Ban on Godot 3 Hallucinations
NEVER emit \`KinematicBody2D\`, \`move_and_slide(velocity)\` with arguments, \`yield()\`, \`connect("sig", self, "_fn")\`, or \`export var\`.

## Mandatory Godot 4.x Idioms
1. **Static Typing Everywhere**: \`@export var move_speed: float = 220.0\`, \`@onready var sprite: AnimatedSprite2D = %Sprite\`, typed arrays \`Array[ItemData]\`, and explicit return types \`-> void\`.
2. **First-Class Signals & Await**: \`signal health_changed(current: int, maximum: int)\`, \`health_changed.connect(_on_health_changed)\`, \`await get_tree().create_timer(0.15).timeout\`.
3. **Call Down, Signal Up + Custom \`Resource\`**: Data definitions (\`WeaponStats extends Resource\` with \`class_name WeaponStats\`) decouple inspector tuning from scene nodes.`,
        playgroundPromptTemplate:
          'Write production-ready strictly-typed Godot 4.x GDScript (zero Godot 3 legacy syntax, using class_name, @export, typed signals, and Custom Resource data) for: {{input}}',
        playgroundInputLabel: 'Godot 4 Gameplay Feature to Build',
        playgroundDefaultInput:
          '2D top-down dash + coyote-time hitbox/hurtbox combat component system',
        seoTitle: 'Godot 4 Strict GDScript Idioms AI Skill - AI Game Skills',
        seoDescription:
          'Stop AI from writing broken Godot 3 syntax; build clean typed Godot 4 systems.',
      },
      zh: {
        locale: 'zh',
        title: 'Godot 4.x 严格类型规范与防 Godot 3 幻觉包',
        summary:
          '彻底根治大模型混写 `KinematicBody2D` / `yield` 等废弃语法的顽疾，落地静态类型信号、Custom Resource 与组件化状态机。',
        skillMarkdown: `## 严厉封杀 Godot 3 遗留幻觉语法
严禁出现 \`KinematicBody2D\`、带参 \`move_and_slide(vel)\`、\`yield()\`、字符串版 \`connect("hit", self, "fn")\` 或旧版 \`export var\`！

## Godot 4.x 现代工程规范
1. **100% 静态类型注解**：全面启用 \`@export var speed: float = 240.0\`、类型化数组 \`Array[CardResource]\` 与函数返回值标注，享受字节码级加速与编译期报错。
2. **一等公民 Signal 与 \`await\`**：使用 \`damaged.emit(amount)\`、\`damaged.connect(_on_damaged)\`，坚持「向下直接调用，向上发射信号（Call Down, Signal Up）」解耦节点树。
3. **\`class_name\` 自定义 \`Resource\` 驱动数据**：技能、卡牌、敌人配置一律继承 \`Resource\`，拒绝硬编码巨型字典。`,
        playgroundPromptTemplate:
          '请输出 100% 纯正严格静态类型的 Godot 4.x GDScript 代码（严禁任何 Godot 3 废弃 API，包含 class_name、@export、一等公民 Signal 与自定义 Resource），功能需求：{{input}}',
        playgroundInputLabel: '要实现的 Godot 4 玩法模块',
        playgroundDefaultInput:
          '含无敌帧残影冲刺（Dash）与 Hitbox/Hurtbox 解耦的 2D 角色战斗组件系统',
        seoTitle: 'Godot 4 GDScript 规范与防幻觉 AI Skill - AI Game Skills',
        seoDescription: '杜绝 Godot 3 过时 API 报错，构建解耦可维护的 Godot 4 游戏工程。',
      },
    },
    files: [],
  },
  {
    id: 'sk_unity_scriptable_architecture',
    slug: 'unity-scriptable-architecture',
    category: 'engines',
    status: 'published',
    version: '1.2.0',
    engines: ['unity'],
    modalities: ['code'],
    stats: { tokenEfficiency: 9, autonomy: 8, complexity: 7 },
    playgroundCostMana: 4,
    playgroundModelClass: 'llm',
    featuredRank: null,
    installCount: 1310,
    translations: {
      en: {
        locale: 'en',
        title: 'Unity Zero-GC Pooling & ScriptableObject Channels',
        summary:
          'Replace singleton spaghetti and GC-spiking `Instantiate` calls with `ObjectPool<T>` and SO Event Channels.',
        skillMarkdown: `## Production Unity C# Guardrails
1. **Zero Per-Frame Allocations in \`Update\`**: Ban LINQ, string concatenation, \`GetComponent<T>()\`, and unpooled \`Instantiate\` inside combat loops; use \`UnityEngine.Pool.ObjectPool<T>\` and pre-allocated \`Physics2D.OverlapCircleNonAlloc\` / buffer spans.
2. **ScriptableObject Event Channels**: Decouple HUD prefabs from player prefabs via \`VoidEventChannelSO\` / \`IntEventChannelSO\` assets so any scene can boot standalone in Play Mode!`,
        playgroundPromptTemplate:
          'Write clean zero-GC Unity 6 C# scripts using UnityEngine.Pool.ObjectPool<T> and ScriptableObject Event Channels (no singletons, no Update allocations) for: {{input}}',
        playgroundInputLabel: 'Unity System / Combat Loop',
        playgroundDefaultInput:
          'Bullet-hell projectile spawner + floating critical damage numbers handling 2,000 active instances at 120 FPS',
        seoTitle: 'Unity Zero-GC & ScriptableObject Architecture AI Skill - AI Game Skills',
        seoDescription: 'Eliminate GC frame spikes and singleton coupling in Unity C# projects.',
      },
      zh: {
        locale: 'zh',
        title: 'Unity 零 GC 对象池与 ScriptableObject 事件通道',
        summary:
          '消灭单例耦合与 `Update` 内存分配掉帧，落地原生 `ObjectPool<T>` 与可独立启动场景的 SO 事件总线。',
        skillMarkdown: `## Unity 高性能与解耦准则
1. **战斗循环零 GC 红线**：严禁在 \`Update\` / 高频弹幕回调中使用 LINQ、字符串拼接或裸调 \`Instantiate/Destroy\`；统一封装 \`UnityEngine.Pool.ObjectPool<T>\` 与 \`NonAlloc\` 物理检测缓冲数组。
2. **ScriptableObject 事件通道替代全局单例**：UI 血条与音效管理器通过订阅 \`EventChannelSO\` 资产通信，任意关卡场景直接点 Play 即可独立调试，告别必须从启动场景进游戏的痛苦！`,
        playgroundPromptTemplate:
          '请编写符合零 GC 规范的现代 Unity C# 代码（使用原生 ObjectPool<T> 与 ScriptableObject 事件通道，零全局单例），目标模块：{{input}}',
        playgroundInputLabel: '要构建的 Unity 高性能模块',
        playgroundDefaultInput: '同屏 2000 发弹幕发射器 + 暴击飘字池系统，保证 120 FPS 零 GC 抖动',
        seoTitle: 'Unity 零 GC 对象池与 SO 解耦架构 AI Skill - AI Game Skills',
        seoDescription: '构建无帧率卡顿、任意场景可独立运行的现代 Unity C# 架构。',
      },
    },
    files: [],
  },
  {
    id: 'sk_webgame_juice_recipe',
    slug: 'webgame-juice-recipe',
    category: 'engines',
    status: 'published',
    version: '1.3.1',
    engines: ['phaser', 'threejs', 'godot4', 'universal'],
    modalities: ['code'],
    stats: { tokenEfficiency: 10, autonomy: 9, complexity: 5 },
    playgroundCostMana: 4,
    playgroundModelClass: 'llm',
    featuredRank: 8,
    installCount: 1760,
    translations: {
      en: {
        locale: 'en',
        title: 'Game Juice Cookbook: Hitstop, Trauma Shake & Squash',
        summary:
          'Turn flat prototypes into visceral arcade action with frame-perfect hitstop, Perlin trauma shake, and white-flash shaders.',
        skillMarkdown: `## The 5-Ingredient Game Feel Stack
1. **Hitstop (Freeze-Frame \`35ms..85ms\`)**: Pause attacker + victim animation/physics while keeping camera shake & hit particles running at full speed!
2. **Squirrel Eiserloh Trauma Camera Shake**: Store \`trauma\` in \`[0, 1]\`, decay linearly per second, and apply \`shake = trauma * trauma\` (quadratic!) via smooth Perlin/simplex noise on \`(offsetX, offsetY, maxAngle = 2.5deg)\` — never jarring random teleport jitter.
3. **1-Frame Pure White Silhouette Flash (\`60ms\`)** + **Volume-Preserving Squash & Stretch (\`scaleX: 1.35, scaleY: 0.74\`, \`scaleX * scaleY ≈ 1.0\`)** easing back via \`easeOutExpo\`.`,
        playgroundPromptTemplate:
          'Write a drop-in TypeScript GameJuiceController (hitstop timer, quadratic trauma camera shake, volume-preserving squash-and-stretch, and hit-flash helper) tailored for: {{input}}',
        playgroundInputLabel: 'Web / 2D Game Prototype Context',
        playgroundDefaultInput:
          'Phaser 3 / HTML5 Canvas brick-breaker roguelike where heavy ball crits shatter armored blocks',
        seoTitle: 'Game Juice & Hitstop Feel AI Skill - AI Game Skills',
        seoDescription:
          'Add arcade hitstop, quadratic trauma screen shake, and squash-stretch juice.',
      },
      zh: {
        locale: 'zh',
        title: '游戏打击感（Game Juice）全套配方：顿帧、创伤震屏与挤压回弹',
        summary:
          '五步把「软绵绵纸片手感」变成街机级爽快反馈：非对称顿帧、二次方创伤相机震动、受击白闪与体积守恒形变。',
        skillMarkdown: `## 街机级打击感五步叠加公式
1. **非对称顿帧（Hitstop \`40ms~85ms\`）**：仅冻结攻击者与受击怪物的位移和动画帧，但**保持相机震动与火花粒子全速播放**，瞬间拉满力量重量感！
2. **二次方创伤震屏（Trauma² Shake）**：维护 \`trauma ∈ [0, 1]\` 随时间线性衰减，实际振幅取 \`trauma²\` 乘连续平滑噪声（偏移 + 微小旋转角 \`±2°\`），丝滑厚重不晃瞎眼。
3. **60ms 纯白剪影受击闪光** + **面积守恒挤压拉伸（\`scaleX * scaleY ≈ 1\`，如落地瞬间 \`1.35 × 0.74\` 后按指数曲线回弹）**。`,
        playgroundPromptTemplate:
          '请编写一套零外部重依赖、开箱即用的 TypeScript GameJuiceController（含非对称顿帧、Trauma² 平滑震屏、体积守恒挤压拉伸与受击白闪），适配场景：{{input}}',
        playgroundInputLabel: '你的小游戏类型与渲染技术栈',
        playgroundDefaultInput:
          '基于 Phaser 3 / Canvas 的弹球打砖块肉鸽，重球暴击击碎装甲砖块的瞬间反馈',
        seoTitle: '游戏打击感 Game Juice 顿帧震屏 AI Skill - AI Game Skills',
        seoDescription: '一键为 Phaser、Canvas 与独立游戏注入顿帧、创伤震屏与体积守恒形变手感。',
      },
    },
    files: [],
  },
];
