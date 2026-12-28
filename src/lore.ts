export type Triple = [number, number, number]
export const PI = Math.PI,
  TAU = 2 * PI
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export function smooth(t: number) {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const delta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export function seed(n: number) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
export const dist = (x: number, z: number, u: number, v: number) => Math.hypot(x - u, z - v)
export const moonMasks = [
  '000011100001111000011100000011000000111000000011000001011100011001111110000111100',
  '000111000011111110011111110111111111111111111111111111011111110011111110000111000',
  '000000000000000111111001111111101110011111000000010000000010000001111100000000000',
]
export const midnight = Date.parse('2027-01-01T00:00:00+08:00')
export const chapter = [
  '序章 · 树洞邮局',
  '第一章 · 茶雾谷',
  '第二章 · 共读书山',
  '第三章 · 风口电台',
  '第四章 · 静音海',
  '第五章 · 还有半座桥',
  '终章 · 月盘窗台',
  '尾声 · 新年的清晨',
]
export const endLetter = [
  '酥壳，今天的信不用读出来。',
  '平时你念到「晚安」，我们就各自去睡了。有时候会想，等最后一盏灯熄了，谁来跟你说呢？',
  '所以今天，我们多坐了一会儿。窗边给你留了位置。你看，月亮画好了。',
  '新年快乐。今晚，换我们陪你到十二点。',
]
export type Quest = { c: number; at: Triple; name: string; act: string; tip: string; r: number; face: number }
function q(
  c: number,
  x: number,
  y: number,
  z: number,
  name: string,
  act: string,
  tip: string,
  face = 0,
  r = 2.7,
): Quest {
  return { c, at: [x, y, z], name, act, tip, r, face }
}
export const tasks = [
  q(0, -100, 0, 25, '取出最后一封信', '取信', '沿着石板路到树洞前，找金色信封。靠近后按 E 或点击互动。'),
  q(0, -64, 0, 36, '搭上折页的纸飞机', '准备出发', '沿路去东边的纸渡口。先和三颗种子说再见。', 1.57, 3.4),
  q(1, -22, 0, 43, '去瀑布下接露', '接露', '蓝色水滴下面有一片亮叶。站上去，用叶片捧住水滴。', 1.7),
  q(1, 1, 0, 48, '浇开银匙下的糖屑', '倾叶', '捧水时双叶不能展开，沿平缓的苔径走到银匙。', 1.57),
  q(1, -22, 0, 43, '回泉眼再接一滴', '接露', '水珠又凝起来了。这次把它带到匙头，融化邮包里的方糖。', -1.7),
  q(1, 1, 0, 48, '在银匙上融化方糖', '融糖', '倒下露水，装好糖浆，等银匙翘起来。', 1.57),
  q(
    2,
    51,
    6,
    49,
    '沿银匙登上书山',
    '扎根',
    '走上翘起的银匙，到第一页尽头。长四格叶桥接到对面的红书签。',
    1.57,
  ),
  q(2, 69, 6, 49, '走过叶桥，拉开红书签', '拉书签', '顺着叶桥走到红色缎带旁，放下通往书顶的折页阶梯。', 1.57),
  q(2, 79, 18, 12, '爬上书顶撑起纸帆', '升帆', '沿着金灯标出的大阶梯登高。在书顶试试风向。'),
  q(3, 79, 18, 6, '乘风飞向电台', '起飞', '起飞后自动展叶，左右调整方向，沿着金圈滑向电台。', 0, 3),
  q(3, 79, 9, -46, '点亮红色开关', '打开电台', '靠近麦克风底座的红色开关。'),
  q(
    4,
    26,
    0,
    -38,
    '追到耳罩边',
    '倾听',
    '沿耳机线落到静音海东岸。按 Q 或点倾听，让叶尖轻触水面。',
    -1.57,
    3.1,
  ),
  q(4, 17, 0.45, -38, '听见第一圈涟漪', '倾听', '踩着浮石靠近发光的水纹。再次倾听，等石头浮起来。', -1.57),
  q(4, 9, 0.45, -38, '找出伙伴的暗号', '听声辨路', '伙伴的敲击一轻、一重、一轻。选中相同的水纹。', -1.57),
  q(4, -2, 0.45, -38, '找回金印信封', '取回信件', '金色封印就在水上。拿到信后，听听还有谁在等你。', -1.57),
  q(4, -14, 0, -38, '到西岸借风回家', '借风回家', '走到海的西岸，和折页一起回到出发的地方。', -1.57),
  q(5, -43, 0, 38, '给枯根接一滴露水', '接露', '在银杯流来的泉水旁接露。', -1.57),
  q(
    5,
    -47,
    0,
    36,
    '朝伙伴伸出半座桥',
    '一起扎根',
    '浇醒东岸的根，让两岸各长四片叶。记得停下，等一声回应。',
    -1.57,
  ),
  q(5, -65, 0, 36, '跨过桥去接大家', '一起走', '回西岸找豆点、麦粒和蒲绒。', -1.57, 3.5),
  q(5, -41, 0, 23, '带伙伴登上纸帆', '调好风向', '和伙伴一起过桥，找到东岸的纸帆升降台。', 1.57, 3.3),
  q(
    6,
    0,
    6,
    -86,
    '给酥壳画一枚月亮',
    '打开糖盘',
    '点亮糖格，画下想送给酥壳的月亮。祝福和署名都可以留空。',
    0,
    3.4,
  ),
  q(7, 0, 6, -86, '自由探索这张书桌', '重画月亮', '回到窗台重画月亮，或在暂停菜单重看烟花。', 0, 3.4),
]
export type Landmark = { name: string; at: Triple; level: number; face: number; description: string }
const l = (
  name: string,
  x: number,
  y: number,
  z: number,
  level: number,
  face: number,
  description: string,
): Landmark => ({ name, at: [x, y, z], level, face, description })
export const stops = [
  l('树洞邮局', -100, 0, 35, 0, 0, '窗灯下的最后一封信'),
  l('纸渡口', -70, 0, 36, 0, 1.57, '从这里飞过星灯河'),
  l('茶雾谷', -26, 0, 47, 2, 0.8, '银杯下的两滴露水'),
  l('共读书山', 46, 6, 49, 6, 1.57, '让路从书页上长出来'),
  l('风口电台', 79, 9, -40, 10, 0, '播出一整晚的声音'),
  l('静音海', 28, 0, -38, 11, -1.57, '藏着三次敲击的耳罩'),
  l('共生桥', -41, 0, 36, 16, -1.57, '另一半路，留给朋友'),
  l('窗台月盘', 0, 6, -80, 20, 0, '一笔一画，把月光送给她'),
]
export const seeds = ['豆点', '麦粒', '蒲绒']
export const stamps = ['歇一会儿', '共读', '顺风']
export const side = [
  l('叶子小凳', -34, 0, 55, 3, 0, '茶谷南边，把蜷起的宽叶浇开。'),
  l('折角邮票', 64, 6, 39, 6, 0, '在书山土座朝右上角连长四次，去翻折角。'),
  l('风向标', 92, 9, -49, 10, 0, '在电台东侧把两面风旗调成同向。'),
]
// Centres, number of volumes, width and depth. The scenery, grading and
// notebook must agree about both the stacks and the lanes between them.
export const bookStacks = [
  [100.25, 19, 6, 13.5, 26],
  [60, 14, 4, 11, 14],
  [46, 25, 3, 9, 21],
  [105, 39, 2, 20, 8],
  [34.85, 33, 2, 5.9, 11],
  [17, 60, 2, 19, 6],
  [94, 67, 3, 16, 14],
  [53, 70, 2, 16, 8],
] as const
export const secrets: [number, number, string, string][] = [
  [-119, 65, '雪松下的灯', '小路很长，灯会一盏盏等你。'],
  [-101, -62, '风车脚下', '写在风里的愿望，转着转着就寄到了。'],
  [-68, -18, '毛线团', '围巾织长了一点，刚好分给两个人。'],
  [-78, 86, '纸船港', '把一年的心事折起来，让它慢慢漂走。'],
  [-20, 82, '饼干野餐', '长大以后，还是可以留一块饼干给自己。'],
  [36, 8, '星愿温室', '没有在冬夜开花的种子，也有它的春天。'],
  [54, -78, '蓝晶雪林', '雪把声音藏起来，等你安静下来再还给你。'],
  [118, -65, '北窗灯塔', '窗前留一盏小灯，给晚一点回家的人。'],
  [118, 0, '铅笔小径', '写错的字能擦掉，走过的弯路也能开花。'],
  [114, 79, '翻页书亭', '书签会记得，明天你可以接着读。'],
  [15, -4, '月芽花园', '今晚，你也照亮过别人的路。'],
  [-33, -68, '邮差营地', '第一颗星升起来的时候，记得抬头。'],
]
export const safePoints: Record<number, Triple> = {
  0: [-100, 0, 36],
  1: [-98, 0, 32],
  2: [-45, 0, 36],
  3: [-22, 0, 44],
  4: [0, 0, 48],
  5: [-22, 0, 44],
  6: [2, 0, 49],
  7: [51, 6, 49],
  8: [69, 6, 49],
  9: [79, 18, 10],
  10: [79, 9, -39],
  11: [28, 0, -38],
  12: [25, 0, -38],
  13: [17, 0.45, -38],
  14: [9, 0.45, -38],
  15: [-2, 0.45, -38],
  16: [-40, 0, 36],
  17: [-43, 0, 38],
  18: [-47, 0, 36],
  19: [-65, 0, 36],
  20: [0, 6, -80],
  21: [0, 6, -80],
}
export const newSave = () => ({
  i: 0,
  stars: 0,
  stamps: 0,
  mask: moonMasks[0],
  draft: moonMasks[0],
  wish: '',
  signed: '',
  print: false,
  draftLetter: null as { wish: string; signed: string; print: boolean } | null,
  liftVanes: [2, 3, 1],
  flags: [0, 2],
  stamp: 0,
  watched: false,
  seen: false,
  route: [] as number[],
  other: [] as number[],
  draftPath: [] as number[],
  heard: false,
  half: [] as number[],
  seedPath: [] as number[],
  bonus: false,
  at: null as Triple | null,
  yaw: 0,
  landing: false,
  day: 0,
})
export type Save = ReturnType<typeof newSave>
export function count(i: number) {
  return i.toString(2).split('1').length - 1
}
export const prefs = {
  sound: true,
  music: true,
  effects: true,
  volume: 0.8,
  volumeVersion: 0,
  assist: true,
  reduced: false,
  quality: 1,
  autoQuality: true,
  look: 1,
  touch: false,
  labels: true,
}
export const progressionKey = 'suke2027_adventure_v1'
export function read<T extends object>(key: string, init: T): T {
  try {
    const v = localStorage.getItem(key)
    if (v) {
      const saved = JSON.parse(v)
      if (saved && typeof saved === 'object')
        for (const key of Object.keys(init) as (keyof T)[]) {
          if (Object.hasOwn(saved, key) && typeof saved[key] === typeof init[key]) init[key] = saved[key]
        }
    }
  } catch {}
  return init
}
export function write(key: string, s: object) {
  try {
    localStorage.setItem(key, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
