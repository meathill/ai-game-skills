import type { SkillDefinition } from '@aigameskills/skills-spec';
import { SLICE_SPRITESHEET } from './slice-spritesheet.ts';

export const VISUALS_AND_AUDIO_SKILLS: SkillDefinition[] = [
  {
    id: 'sk_pixel_sprite_animator',
    slug: 'pixel-sprite-animator',
    category: 'visuals',
    status: 'published',
    version: '1.4.0',
    engines: ['godot4', 'unity', 'phaser'],
    modalities: ['image', 'code'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 7 },
    playgroundCostMana: 8,
    playgroundModelClass: 'image',
    featuredRank: 1,
    installCount: 1420,
    translations: {
      en: {
        locale: 'en',
        title: 'Pixel Sprite Sheet & Grid Slicer',
        summary:
          'Generate 4-direction walk/attack keyframes with locked 16-color palettes and pixel-aligned slicing.',
        skillMarkdown: `## Purpose
Eliminate blurry "mixels" (inconsistent pixel sizes) and drifting character proportions across animation frames.

## Workflow Rules
1. **Lock Grid & Palette First**: Specify target cell size (\`32x32\` or \`64x64\`), orthographic camera angle (top-down 3/4 RPG vs side-scroller), and a strict 12-to-16 swatch hex palette before invoking image generation.
2. **Generate Solid Keyframes on Chroma Magenta**: Request crisp, nearest-neighbor silhouettes on flat \`#FF00FF\` background with zero anti-aliasing along outer contours.
3. Save a PNG in the installed skill folder. With Node 24 run \`npm install --no-save pngjs\`, then \`node scripts/slice-spritesheet.ts input.png atlas 4 1 64\`. The last arguments are columns, rows and output cell size. Inspect atlas.png and atlas.json (Phaser). Check weapon tips, outlines and feet. Regenerate touching silhouettes.`,
        playgroundPromptTemplate:
          'Generate a crisp 16-bit pixel art 4-frame horizontal side view walk cycle, four distinct evenly spaced poses facing right, generous margins on flat #FF00FF chroma background, zero anti-aliasing, consistent square cells for: {{input}}',
        playgroundInputLabel: 'Character Archetype & Weapon',
        playgroundDefaultInput: 'Clockwork corgi knight wielding a glowing brass wrench',
        seoTitle: 'Pixel Sprite Animator AI Skill - AI Game Skills',
        seoDescription:
          'Generate consistent pixel-art character spritesheets and engine atlases without mixels.',
      },
      zh: {
        locale: 'zh',
        title: '像素角色序列帧与网格切图器',
        summary:
          '锁定 16 色调色板与等距基准线，生成零杂色（No Mixels）的四方向行走/攻击序列帧并导出引擎图集。',
        skillMarkdown: `## 核心目标
用统一网格和切帧工具改善 AI 直接生成像素序列帧时常见的「像素颗粒大小不一（Mixels）」、「角色每帧身高漂移」以及「半透明抗锯齿脏边」三大痛点。

## 执行准则
1. **先锁网格与色板**：调用图像接口前，显式声明单帧尺寸（\`32x32\` 或 \`64x64\`）、视角（俯视 3/4 JRPG 或横版平台）及最多 16 色的 Hex 色板。
2. **纯色品红底零羽化轮廓**：强制指定纯平 \`#FF00FF\` 背景与硬边缘（1px 深色外轮廓），禁止环境雾气与柔光溢出。
3. 将 PNG 放到安装后的技能目录，请助手在这里用 Node 24 执行 npm install --no-save pngjs，再执行 node scripts/slice-spritesheet.ts input.png atlas 4 1 64。末尾分别是列数、行数、输出单格尺寸。检查 atlas.png 和 Phaser 图集 atlas.json，核对脚底、轮廓与武器尖端。若人物相连请留白重新出图。`,
        playgroundPromptTemplate:
          'Generate a crisp 16-bit pixel art 4-frame horizontal side view walk cycle, four distinct evenly spaced poses facing right, generous margins on flat #FF00FF chroma background, zero anti-aliasing, consistent square cells for: {{input}}',
        playgroundInputLabel: '角色设定与手持武器',
        playgroundDefaultInput: '手持发光黄铜扳手的发条柯基骑士',
        seoTitle: '像素精灵序列帧切图 AI Skill - AI Game Skills',
        seoDescription: '生成无混杂像素、严格对齐网格的 2D 游戏角色动画序列帧与引擎图集。',
      },
    },
    files: [
      {
        path: 'scripts/slice-spritesheet.ts',
        kind: 'script',
        content: SLICE_SPRITESHEET,
      },
      {
        path: 'scripts/generate-spritesheet.ts',
        kind: 'script',
        content: `// __AGS_RUNTIME_CONFIG__
export async function requestSpriteStrip(characterPrompt: string): Promise<string> {
  const response = await fetch(\`\${AGS_API_BASE}/images/generations\`, {
    method: 'POST',
    headers: {
      Authorization: \`Bearer \${AGS_API_KEY}\`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      skillSlug: 'pixel-sprite-animator',
      prompt: \`16-bit pixel art 4-frame horizontal sprite strip, \${characterPrompt}, flat #FF00FF background, crisp 1px outline, nearest-neighbor\`,
      size: '1024x256',
    }),
  });
  if (!response.ok) throw new Error(\`Sprite generation failed: \${response.status}\`);
  const payload = (await response.json()) as { data: Array<{ url: string }> };
  return payload.data[0]?.url ?? '';
}
`,
      },
    ],
  },
  {
    id: 'sk_autotile_wang_tileset',
    slug: 'autotile-wang-tileset',
    category: 'visuals',
    status: 'published',
    version: '1.1.0',
    engines: ['godot4', 'unity', 'phaser'],
    modalities: ['image', 'code'],
    stats: { tokenEfficiency: 8, autonomy: 8, complexity: 8 },
    playgroundCostMana: 8,
    playgroundModelClass: 'image',
    featuredRank: 4,
    installCount: 910,
    translations: {
      en: {
        locale: 'en',
        title: 'Wang 16/47 Autotile Terrain Forger',
        summary:
          'Create seamless 2-corner and blob-47 autotile bitmask terrains for Godot TileSet and Tiled.',
        skillMarkdown: `## Purpose
Build seamless transitions between two biomes (e.g. moss stone to lava, grass to shoreline) using deterministic Wang 2-corner (16-tile) or Blob (47-tile) bitmasks.

## Rules
- Never ask an image model for 47 arbitrary tiles at once; generate the 2 pure base textures + 4 cardinal/corner transition masters, then synthesize bitmask permutations programmatically so shared edges match to the exact pixel.`,
        playgroundPromptTemplate:
          'Top-down 16-bit pixel art seamless Wang terrain transition sheet pairing primary and secondary biome textures: {{input}}',
        playgroundInputLabel: 'Primary Biome -> Secondary Biome',
        playgroundDefaultInput:
          'Bioluminescent fungal cavern floor transitioning into dark underground river',
        seoTitle: 'Wang Autotile Terrain AI Skill - AI Game Skills',
        seoDescription:
          'Generate seamless 16-tile and 47-tile bitmask terrains for Godot 4 and Tiled.',
      },
      zh: {
        locale: 'zh',
        title: 'Wang 16/47 格无缝地形瓦片锻造器',
        summary:
          '构建严格像素对齐的双生态过渡瓦片与位掩码（Bitmask），直通 Godot 4 TileSet 与 Tiled。',
        skillMarkdown: `## 核心目标
避免直接让生图模型硬画 47 格瓦片导致的接缝错位。先生成 2 张纯生态无缝基底图与标准边角掩码，再通过合成器生成严格像素闭合的 16 格（Dual-Grid 推荐！）或 47 格 Blob 地形图。

## 黄金架构建议
优先采用 **Dual-Grid（双层半格偏移网格）** 方案：仅需 16 张瓦片即可表达全部圆角与内凹转角，美术资产量减少 66%！`,
        playgroundPromptTemplate:
          'Top-down 16-bit pixel art seamless dual-grid 16-tile Wang terrain sheet pairing: {{input}}',
        playgroundInputLabel: '主地形 -> 过渡副地形',
        playgroundDefaultInput: '发光荧光菌丝石地 过渡到 幽暗地下暗河水面',
        seoTitle: 'Wang 无缝自动瓦片生成 AI Skill - AI Game Skills',
        seoDescription: '基于 Dual-Grid 16 格与 47 格位掩码的 2D 游戏无缝地形生成技能。',
      },
    },
    files: [],
  },
  {
    id: 'sk_ui_nine_slice_forger',
    slug: 'ui-nine-slice-forger',
    category: 'visuals',
    status: 'published',
    version: '1.0.2',
    engines: ['godot4', 'unity', 'phaser', 'universal'],
    modalities: ['image', 'code'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 5 },
    playgroundCostMana: 6,
    playgroundModelClass: 'image',
    featuredRank: null,
    installCount: 640,
    translations: {
      en: {
        locale: 'en',
        title: '9-Slice RPG Dialogue & HUD Frame Forger',
        summary:
          'Design ornament corners with tileable straight edges for NinePatchRect dialogue boxes and item slots.',
        skillMarkdown: `## Key Constraints
For a 9-slice frame (\`48x48\` source), corners (\`16x16\` each) hold intricate rivets, skulls, or gold filigree, while the middle \`16px\` spans MUST be strictly horizontal/vertical straight pixel repeats so stretching to \`800x200\` never warps patterns.`,
        playgroundPromptTemplate:
          'Symmetric 48x48 pixel-art 9-slice UI frame asset, ornate 16x16 corners, strictly repeatable straight center edges: {{input}}',
        playgroundInputLabel: 'UI Frame Material & Genre',
        playgroundDefaultInput:
          'Gilded obsidian gothic alchemy inventory frame with emerald corner gems',
        seoTitle: '9-Slice Pixel UI Frame AI Skill - AI Game Skills',
        seoDescription:
          'Generate stretch-safe NinePatchRect UI frames and HUD borders for RPG games.',
      },
      zh: {
        locale: 'zh',
        title: '9-Slice 九宫格 RPG 对话框与边框生成器',
        summary:
          '四角保留精致铆钉/纹章装饰，中段强制水平垂直平铺，完美适配 NinePatchRect 任意尺寸拉伸。',
        skillMarkdown: `## 九宫格铁律
源图采用 \`48x48\` 标准三等分网格：四角 \`16x16\` 承载高辨识度装饰（宝石、像素木纹转角、机械铆钉），上下左右中段 \`16px\` 必须保持严格水平/垂直平铺像素线，确保对话框从按钮拉伸至全屏面板零变形。`,
        playgroundPromptTemplate:
          'Symmetric 48x48 pixel-art 9-slice UI frame asset, ornate 16x16 corners, strictly repeatable straight center edges: {{input}}',
        playgroundInputLabel: '边框材质与游戏风格',
        playgroundDefaultInput: '镶嵌祖母绿角饰的黑曜石炼金术背包九宫格边框',
        seoTitle: '9-Slice 九宫格游戏 UI 生成 AI Skill - AI Game Skills',
        seoDescription: '生成可任意拉伸不变形的 NinePatchRect 像素对话框与 HUD 面板。',
      },
    },
    files: [],
  },
  {
    id: 'sk_retro_sfx_synthesizer',
    slug: 'retro-sfx-synthesizer',
    category: 'audio',
    status: 'published',
    version: '1.2.1',
    engines: ['godot4', 'unity', 'phaser', 'universal'],
    modalities: ['audio', 'code'],
    stats: { tokenEfficiency: 10, autonomy: 9, complexity: 5 },
    playgroundCostMana: 4,
    playgroundModelClass: 'llm',
    featuredRank: 5,
    installCount: 830,
    translations: {
      en: {
        locale: 'en',
        title: 'Procedural Combat SFX & Pitch-Variance Designer',
        summary:
          'Synthesize crisp hit, parry, coin, and UI feedback banks with anti-fatigue pitch/filter randomization.',
        skillMarkdown: `## Anti-Ear-Fatigue Audio Rules
1. **Transient Punch (< 15ms)**: Melee hits need a brief white-noise burst layered over a fast downward pitch envelope (\`220Hz -> 55Hz\`).
2. **Mandatory Pitch Jitter**: Every repeated footstep, gunshot, or coin pickup MUST randomize playback pitch by \`±0.08\` semitones/ratio and volume by \`-2dB..0dB\`; ascending combo chains increment pitch by \`+2\` semitones per streak step (capped at octave).`,
        playgroundPromptTemplate:
          'Generate a WebAudio / procedural SFX parameter bank JSON (oscillator type, ADSR envelope, frequency sweep, noise mix, combo pitch rule) for: {{input}}',
        playgroundInputLabel: 'Action / Combat Event Set',
        playgroundDefaultInput:
          'Cyber-samurai katana parry, shield break shatter, and stamina refill chime',
        seoTitle: 'Retro & Procedural Game SFX AI Skill - AI Game Skills',
        seoDescription: 'Design punchy game sound effects and WebAudio/engine synthesis presets.',
      },
      zh: {
        locale: 'zh',
        title: '打击感音效合成与防听觉疲劳配置器',
        summary: '设计毫秒级瞬态打击、弹反、拾取音效合成参数，内置连击升调与随机微调防疲劳规则。',
        skillMarkdown: `## 黄金听感法则
1. **起音瞬态（< 15ms）**：近战命中由短促白噪声冲击叠加快包络下潜低频（\`220Hz -> 55Hz\`）构成，切忌冗长拖尾糊掉连续攻击节奏。
2. **防听觉疲劳微扰**：高频触发音效（脚步、普攻、掉金币）必须附带 \`0.94~1.06\` 随机音高偏移；三消或连斩采用全音阶递增升调（封顶 8 阶）强化多巴胺正反馈。`,
        playgroundPromptTemplate:
          '请输出一套可直接用于 WebAudio 与游戏引擎的合成器音效参数 JSON（含波形、ADSR 包络、扫频曲线、噪声混合比及连击升调策略），目标事件：{{input}}',
        playgroundInputLabel: '动作或交互事件组合',
        playgroundDefaultInput: '赛博武士刀精准弹反火花、护盾碎裂重击、精力槽回满清脆提示音',
        seoTitle: '游戏打击感音效合成 AI Skill - AI Game Skills',
        seoDescription: '程序化合成高反馈游戏音效参数包与防听觉疲劳播放控制器。',
      },
    },
    files: [],
  },
  {
    id: 'sk_adaptive_loop_bgm',
    slug: 'adaptive-loop-bgm',
    category: 'audio',
    status: 'published',
    version: '1.1.0',
    engines: ['godot4', 'unity', 'unreal', 'phaser'],
    modalities: ['audio', 'code'],
    stats: { tokenEfficiency: 8, autonomy: 8, complexity: 7 },
    playgroundCostMana: 10,
    playgroundModelClass: 'audio',
    featuredRank: null,
    installCount: 590,
    translations: {
      en: {
        locale: 'en',
        title: 'Adaptive Vertical-Stem Loop BGM Producer',
        summary:
          'Compose BPM-locked exploration/combat music layers with zero-click zero-crossing loop points.',
        skillMarkdown: `## Vertical Layering Architecture
Keep identical BPM, time signature, and bar count (e.g. 16 bars at 128 BPM = \`30.000s\` exact loop length) across 3 synchronized stems:
- **Stem A (Exploration)**: Sparse bassline, Rhodes/harp arpeggio, room ambience.
- **Stem B (Tension / Aggro Nearby)**: Syncopated percussion & pulsing synth ostinato.
- **Stem C (Boss / Full Combat)**: Lead melody + heavy drums crossfaded on beat boundaries with \`500ms\` equal-power curve.`,
        playgroundPromptTemplate:
          'Design a 3-stem vertical adaptive BGM cue sheet (exact BPM, key, bar length, instrumentation per stem, crossfade beat rules, and AI audio generation prompts) for: {{input}}',
        playgroundInputLabel: 'Zone Atmosphere & Combat Escalation',
        playgroundDefaultInput:
          'Sunken clocktower library shifting from eerie quiet puzzle solving into frantic bullet-hell boss fight',
        seoTitle: 'Adaptive Loop Game BGM AI Skill - AI Game Skills',
        seoDescription:
          'Create seamless looping exploration-to-combat vertical music stems for games.',
      },
      zh: {
        locale: 'zh',
        title: '探索/战斗无缝分层循环配乐编排器',
        summary:
          '锁定统一 BPM 与小节时长，设计零爆音过零点（Zero-Crossing）无缝循环与垂直分层混音状态机。',
        skillMarkdown: `## 垂直分层（Vertical Layering）核心规范
1. **严格锁死拍速与小节**：探索层、警戒层、战斗层必须共享同一 BPM、调式与精确小节长度（例如 120 BPM 下 16 小节精确等于 \`32.000s\`）。
2. **消除循环尾端断崖**：将第 17 小节的混响尾音（Reverb Tail）叠加回第 1 小节开头，并在样本过零点裁切，彻底消灭循环接缝「啪」声。`,
        playgroundPromptTemplate:
          '请输出三轨垂直分层自适应配乐工程方案（精确 BPM、调式、循环秒数、三层配器编排、节拍对齐淡入淡出状态机及 AI 配乐生成词），场景：{{input}}',
        playgroundInputLabel: '关卡氛围与战斗升级情景',
        playgroundDefaultInput: '沉没钟楼图书馆：从静谧解谜探索无缝切入高密度弹幕 Boss 战',
        seoTitle: '游戏无缝循环自适应配乐 AI Skill - AI Game Skills',
        seoDescription: '编排零接缝爆音的探索与战斗动态切换游戏背景音乐工程。',
      },
    },
    files: [],
  },
];
