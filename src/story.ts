import { count, secrets, stamps, type Save } from './lore'

// Use the same destination and message in the journal, at the top of the
// screen and when listening on an empty path. Do not modify the shared quests.
export function collectionGoal(s: Save) {
  if (s.i !== 21) return
  const leaves = secrets.length - count(s.stars)
  const letters = stamps.length - count(s.stamps)
  if (letters)
    return {
      hint: leaves ? `还差 ${leaves} 枚叶印、${letters} 枚邮票。` : `叶印齐了，还差 ${letters} 枚邮票。`,
      action: 'openLetters',
      label: '伙伴来信',
    }
  if (leaves)
    return {
      hint: `邮票齐了，还差 ${leaves} 枚叶印。`,
      action: 'openLeaves',
      label: '寻找叶印',
    }
  return {
    hint: '收齐啦！快去相机拍张「围读」合影。',
    action: 'card',
    label: '看明信片',
  }
}

// Taking a detour can teach a skill a step before the main story records it.
export const learned = (s: Save, level: number) =>
  s.i >= level || (level === 3 && !!(s.stamps & 1)) || (level === 7 && !!s.other.length)
export const abilities: [number, string, string, string][] = [
  [3, '接露', '把一滴水捧在叶间。', 'drop'],
  [7, '扎根', '在土座上长出新路。', 'roots'],
  [9, '展叶', '空中按住跳跃滑翔。', 'wing'],
  [12, '倾听', '听见远处的三声回应。', 'ear'],
  [21, '初花', '在相机里切换花穗。', 'leaf'],
]
export const chaptersText: [number, string][] = [
  [1, '邮包里有一颗方糖、一只小瓶和一封写着「请在月光下展开」的信。'],
  [6, '回头看，银匙还在。那条斜坡是两滴露水托起来的。'],
  [8, '红书签落下，我第一次走在自己长出的路上。'],
  [10, '风把我举得很高。从这里看，出发的地方只有一粒豆子大。'],
  [14, '耳机里的回声很多。我认得哪三声是给我的。'],
  [19, '一根尺子不够长。两边都伸出叶子，路就有了。'],
  [20, '方糖已经融成了金色的糖浆。窗边还给她留了位置。'],
  [21, '亲爱的收信人，愿你的新年也有人守着一盏灯。'],
]
export const travelText = {
  fold: '小苏把豆点的那句话，和信一起揣进了邮包。',
  glide: '穿过三个风圈　·　用 A / D、方向键或左右拖动调整航线',
  wire: '风把信吹进了耳罩，追上那枚金印！',
  wind: '月盘就在前方。小苏决定先回去接大家。',
  lift: '风刚好，四位乘客，一起去窗边。',
}
export const greetings = [
  '沿石板路走到亮着的信封前。',
  '沿路向东，寻找三颗种子。',
  '走到蓝色水珠下接露。',
  '把第一滴露水带到银匙。',
  '回到茶杯的瀑布下。',
  '双叶捧好，别让方糖等太久。',
  '走上银匙，去前方的土座。',
  '叶桥已经接通。去红书签旁。',
  '先往东走，再沿书签台阶向上。',
  '到纸帆前选「起飞」，双叶就会展开。',
  '红开关在麦克风的脚下。',
  '站在东岸，听一听水面。',
  '踩上浮石，再听一次。',
  '一轻，一重，一轻。',
  '去金色封印闪光的地方。',
  '走到水的另一边。',
  '杯沿的泉水流到了这里。',
  '把两岸的四片叶子接起来。',
  '渡过星灯河，迎接三颗种子。',
  '一起过桥，登上升风台。',
  '把糖浆倒入月盘，亲手作画。',
]
