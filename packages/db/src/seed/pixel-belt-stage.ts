import type { SkillDefinition } from '@aigameskills/skills-spec';

const prompt =
  'Original high-end pixel art arcade belt-scroller, orthographic side view with a slightly visible floor. {{input}}. Wide panoramic backdrop, horizon at 52%, lower 43% unobstructed walkable ground extending across the entire width, no platform gaps, no characters, no text or HUD. Crisp stepped edges.';

export const PIXEL_BELT_STAGE: SkillDefinition = {
  id: 'sk_pixel_belt_stage',
  slug: 'pixel-belt-stage',
  category: 'visuals',
  status: 'published',
  version: '1.0.0',
  engines: ['phaser', 'godot4', 'unity'],
  modalities: ['image'],
  stats: { tokenEfficiency: 7, autonomy: 7, complexity: 6 },
  featuredRank: null,
  playgroundCostMana: 8,
  playgroundModelClass: 'image',
  installCount: 0,
  files: [],
  translations: {
    zh: {
      locale: 'zh',
      title: '横版街机像素战场',
      summary: '制作可上下走位的横版街景，分开处理远景、宽地面、遮挡物和动态火光。',
      skillMarkdown: `## 先定地面
以 480×270 为一个视口，站立角色高约 48 像素。平视侧面，略俯看地面。先做无人全景，地平线落在画面约 52%，下方 43% 保留连续地面。左右边缘地面齐平，不画台阶与文字。
## 分层
远处山林用冷色低对比，建筑轮廓清楚，地面减少高光。另起一张纯品红底道具表，每格一个物体，依次画实心掩体、囚笼、火盆。用脚底作为排序点。火焰、火星和命中闪光单独绘制，不能烘焙到可移动物体背后。
## 验收
最近邻缩放，按整数像素显示。把一名角色分别放在地面的近端与远端，确认脚底不悬空、掩体前后遮挡正确、巡逻路线连通。`,
      playgroundPromptTemplate: prompt,
      playgroundInputLabel: '地点、时段、主色与远景',
      playgroundDefaultInput: '月光下的兽人前哨，靛蓝松林、赭色帐篷和火把',
      seoTitle: '横版街机像素场景制作',
      seoDescription: '用独立的场景和道具层搭建可纵深移动的横版战场。',
    },
    en: {
      locale: 'en',
      title: 'Pixel Art Belt-Scroller Stage',
      summary: 'Build a deep walkable lane with separate cover, props and light effects.',
      skillMarkdown: `## Block out the lane
Use a 480×270 viewport with a 48 px actor. In a side view with a slight downward tilt, place the horizon near 52% and reserve the bottom 43% for continuous floor. Keep both edges level. Omit actors, text and platform gaps.
## Layers
Separate the cool distant silhouette, legible architecture and low-contrast dirt. Make a second sheet on solid magenta with one prop per cell for barricades, cages and braziers. Sort by ground contact. Add flame, sparks and impact flashes separately.
## Check
Scale in integer steps with nearest sampling. Move an actor along both edges, then behind cover. Check foot contact, depth order and clear patrol paths.`,
      playgroundPromptTemplate: prompt,
      playgroundInputLabel: 'Place, time, palette and skyline',
      playgroundDefaultInput: 'Moonlit orc outpost with indigo pines, ochre tents and torches',
      seoTitle: 'Pixel art stages for arcade brawlers',
      seoDescription: 'Build walkable belt-scroller backgrounds and props with depth.',
    },
  },
};
