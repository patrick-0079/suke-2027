import { key, prefs } from './harness.mjs'

// Synthetic, offline v1 save with a sealed letter and a distinct unfinished draft.
export const completed = {
  i: 21,
  stars: 4095,
  stamps: 7,
  mask: '000111000011111110011111110111111111111111111111111111011111110011111110000111000',
  draft: '000000000000000111111001111111101110011111000000010000000010000001111100000000000',
  wish: '月亮和雪地里的星星✨👨‍👩‍👧‍👧',
  signed: '纸船桨🛶',
  print: true,
  draftLetter: { wish: '留给明天的草稿🌿小苏', signed: '小月牙🌓', print: false },
  liftVanes: [0, 0, 0],
  flags: [1, 1],
  stamp: 4,
  watched: true,
  seen: true,
  route: [-1, -2, -1, 0],
  other: [-1, -2, -3, -4],
  draftPath: [1, 0, 1, 0],
  heard: true,
  half: [],
  seedPath: [],
  bonus: false,
  at: [0, 6.4, -86],
  yaw: 1.335,
  landing: true,
  day: 1,
}

export async function seed(page, primary = completed, checkpoint = completed) {
  await page.evaluate(
    ({ key, prefs, primary, checkpoint }) => {
      localStorage.setItem(prefs, JSON.stringify({ quality: 0, sound: false, reduced: true }))
      for (const [name, value] of [
        [key, primary],
        [key + '_checkpoint', checkpoint],
      ]) {
        if (value === null) localStorage.removeItem(name)
        else localStorage.setItem(name, typeof value === 'string' ? value : JSON.stringify(value))
      }
    },
    { key, prefs, primary, checkpoint },
  )
}
