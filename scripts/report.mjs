import { fs, path, prod, assert } from '../tests/lib.mjs'
import { createHash } from 'node:crypto'
const preview = process.argv.includes('--preview')
const base = preview ? 'tmp/qa/guide' : 'release'
const game = path.basename(prod)
const video = '今晚换我们画月亮-实机短片.mp4'
const dir = '实机截图'
const read = async (file) => JSON.parse(await fs.readFile('tmp/qa/' + file + '.json', 'utf8'))
// A layout preview may precede a new test. Missing measurements must never
// turn into plausible-looking numbers in the guide.
const readCheck = (file) =>
  read(file).catch((error) => {
    if (preview) return null
    throw error
  })
const [
  suite,
  cross,
  reel,
  routes,
  terrain,
  walking,
  steering,
  framing,
  party,
  cam,
  panels,
  board,
  status,
  markers,
  touch,
  speed,
  speedLog,
  quality,
  precision,
  localResume,
  reentry,
] = await Promise.all(
  [
    'final',
    'compatibility',
    'reel/video',
    'routes',
    'terrain-audit/terrain',
    'terrain-audit/walking',
    'steering/results',
    'framing/frames',
    'party/log',
    'camera/visibility',
    'panels/metrics',
    'board/grid',
    'status/notices',
    'tracking/markers',
    'touch/issues',
    'speed/speed',
    'speed/log',
    'quality/metrics',
    'precision/log',
    'local-resume',
    'reentry/log',
  ].map(read),
)
const orbits = await read('camera/orbits')
const [stride, stairs, gaps, sightlines, crystals] = await Promise.all(
  [
    'stair-pose-current/summary',
    'stair-pose-current/log',
    'book-gaps/log',
    'sightlines/log',
    'camera/crystals',
  ].map(readCheck),
)
const crossings = gaps?.log[0]?.data
const falls = gaps?.log[1]?.data
const sightRuns = sightlines?.log.reduce((n, row) => n + row.data.length, 0)
const [flight, score, lens, layout, legacy, complete, startup, standalone, restart] = await Promise.all(
  [
    'flight/log',
    'music/log',
    'portrait/log',
    'layout/metrics',
    'legacy/report',
    'complete/log',
    'startup/log',
    'standalone/log',
    'restart/test',
  ].map(readCheck),
)
const [contacts, snow, shadow, bends, mouse, loudness, rotation] = await Promise.all(
  [
    'contacts/contacts',
    '1.0.7/snow/log',
    'shadow/log',
    'bends/results',
    'mouse/log',
    'loudness/log',
    'rotation/log',
  ].map(readCheck),
)
const [cues, companionShots, year, fireworks] = await Promise.all(
  ['cues/log', 'companionsPhoto/log', 'sky/year', 'sky/log'].map(readCheck),
)
const returns = await readCheck('returns/log')
const album = await readCheck('album/log')
const pages = album?.log.find(({ data }) => data?.scenes?.includes('10-dawn'))?.data
const takeoffs = contacts?.cases.filter((c) => c.label === 'continuous takeoff over folded edge')
const ice = contacts?.cases.find((c) => c.label === 'shore ice with dew')
const stand = contacts?.cases.find((c) => c.label === 'stable support')
const rim = contacts?.cases.find((c) => c.label === 'stationary wing rim')
const groupView = companionShots?.log[0]?.data
const yearSamples = year?.reduce((n, o) => n + o.samples, 0)
const { sweep, counts, rayTests, oriented, mismatchCount } = contacts ?? {}
const checkedSolids = Object.values(counts ?? {}).reduce((sum, batch) => sum + batch.checked, 0)
const plane = contacts?.cases.find((c) => c.label === 'folded paper projection')
const snowEntries = Object.fromEntries((snow?.log ?? []).map(({ title, data }) => [title, data]))
const { terrain: surface, boundary, river, 'edge views': edges, 'stop before rails': railStops } = snowEntries
const railViews = ['railStreet', 'railReverse', 'railNW', 'railNE', 'railSW', 'railSE']
  .map((id) => snowEntries[id]?.cut)
  .filter(Number.isInteger)
const lights = snowEntries['light strings']
const scenicViews = ['postNW', 'postNE', 'postSW', 'postSE', 'lowLantern', 'treeFoot']
  .map((id) => snowEntries[id]?.cut)
  .filter(Number.isInteger)
const winterViews = (snow?.log ?? []).filter(({ data }) => data.id)
const cutaways = winterViews.filter(({ data }) => data.cut !== undefined)
const shadowRuns = (shadow?.log ?? []).filter(({ data }) => data.correctPasses !== undefined)
const shadowFrames = shadowRuns.reduce((n, { data }) => n + data.frames, 0)
const lightFrames = shadowRuns.reduce((n, { data }) => n + (data.maxOffset === null ? data.frames : 0), 0)
const waiting = shadow?.log.find(({ data }) => data.separation !== undefined)?.data
const turn = mouse?.log.find(({ data }) => data?.radians !== undefined)?.data
const photoSize = mouse?.log.find(({ data }) => Array.isArray(data))?.data
const tracks = loudness?.log.find(({ data }) => data?.travel)?.data
const effects = loudness?.log.find(({ data }) => data?.knock)?.data
const mix = loudness?.log.find(({ data }) => data?.loud)?.data
const leafStops = new Set(routes.extra.map((r) => r.from)).size
const leafCount = new Set(routes.extra.map((r) => r.target.join())).size
const routeFailures =
  routes.fail.length + [...routes.out, ...routes.other, ...routes.extra].filter((p) => !p.ok).length
const byStep = {}
for (const row of bends?.rows ?? []) byStep[row.i + 1] = (byStep[row.i + 1] || 0) + 1
const pixels = await Promise.all(
  ['Edge', 'chromium', 'firefox', 'webkit'].map(async (engine) => {
    const prefix = engine === 'Edge' ? '' : 'compat/' + engine + '/'
    const measurements = await readCheck(prefix + 'pixels/sizes')
    return { engine, 样本: measurements?.rows.length ?? 0, 失败: measurements?.bad.length ?? null }
  }),
)
const bytes = await fs.readFile(prod)
const sha256 = createHash('sha256').update(bytes).digest('hex')
if (!preview) {
  for (const name of [
    'paths',
    'terrain',
    'contacts',
    'snow',
    'shadow',
    'bends',
    'sightlines',
    'stair-pose',
    'book-gaps',
    'mouse',
    'loudness',
    'rotation',
    'companionsPhoto',
    'cues',
    'firework',
  ])
    assert(
      suite.tests.some((t) => t.script === 'tests/' + name + '.mjs' && t.exit === 0),
      'Run npm run test:all with tests/' + name + '.mjs.',
    )
  for (const [name, result] of Object.entries({
    snow,
    shadow,
    mouse,
    loudness,
    rotation,
    cues,
    companionShots,
    stairs,
    gaps,
    sightlines,
    fireworks,
  }))
    assert(
      result.ok && !result.errors.length && !result.network.length && result.log.length,
      'Incomplete or failed ' + name + ' check.',
    )
  assert(
    stride?.frames > 0 &&
      !stride.failures.length &&
      crossings?.length >= 72 &&
      falls?.length >= 30 &&
      sightRuns >= 194 &&
      crystals?.length >= 72,
    'Check stair animation, close-up camera paths and landings.',
  )
  assert(
    ice?.starts > 175 &&
      ice.returned === ice.starts &&
      ice.lateral === ice.starts &&
      ice.rescued === ice.starts &&
      ice.detours.length === ice.blocked.length &&
      !ice.errors.length &&
      rim?.samples > 120 &&
      !rim.bounces &&
      stand?.samples > 150000 &&
      !stand.bad.length,
    'Check shore ice, wing rims and support heights.',
  )
  assert(
    cues.log.length >= 4 && groupView?.checks >= 27 && !groupView.failed && groupView.solo >= 6,
    'Check nearby actions and group pictures.',
  )
  assert(
    album?.ok && pages?.samples === 10 && pages.scenes.includes('12-book'),
    'Check the pages in the reading nook and dawn portraits.',
  )
  assert(
    year?.length >= 21 &&
      year.every((row) => row.samples === 41 && !row.lost && row.clearance > 1) &&
      year.some((row) => row.k === 'card'),
    'Check the 2027 lights against the rooftops.',
  )
  assert(
    orbits.length >= 40 &&
      orbits.every((r) => r.frames >= 304 && !r.clippedParts && !r.blocked && !r.jerks && !r.bad) &&
      orbits.some((r) => r.vertices > 0),
    'Check camera orbits and moving character geometry.',
  )
  assert(
    routes.area >= 30000 &&
      routes.area <= 270 * 200 &&
      !routeFailures &&
      routes.checked.book > 0 &&
      routes.checked.cross > 0 &&
      routes.out.length === 22 &&
      leafStops === 8 &&
      leafCount === 12 &&
      new Set(routes.extra.map((r) => [r.from, ...r.target].join())).size === leafStops * leafCount &&
      terrain.total === terrain.passed &&
      !terrain.errors.length &&
      !walking.failures.length &&
      !steering.failures.length,
    'Check route coverage and terrain tests.',
  )
  assert(
    !contacts.errors.length &&
      !contacts.bad.length &&
      contacts.total > 0 &&
      contacts.total === contacts.cases.length &&
      contacts.cases.every((c) => c.ok) &&
      mismatchCount === 0 &&
      checkedSolids > 0 &&
      Object.values(counts).every((batch) => batch.checked === batch.solid) &&
      rayTests > 5000 &&
      oriented > 500 &&
      plane?.sampled > 0 &&
      plane.planeError === 0 &&
      sweep.runs > 19500 &&
      sweep.steps >= sweep.runs &&
      !sweep.errors.length &&
      sweep.invalid + sweep.rise + sweep.inside + sweep.water + sweep.position === 0,
    'Check mesh contacts and the walk, run and jump sweep.',
  )
  assert(
    river.running > 3000 &&
      surface.cells > 0 &&
      surface.raised > 0 &&
      !surface.bad.length &&
      surface.homes > 0 &&
      surface.floating === 0 &&
      surface.river === -0.26 &&
      surface.sea > 0 &&
      surface.coverage > 0 &&
      surface.missing === 0 &&
      !surface.overlaps.length &&
      snowEntries['terrace brown'] < 100 &&
      cutaways.length > 0 &&
      cutaways.every(({ data }) => data.cut === 0) &&
      boundary.samples > 0 &&
      !boundary.misses.length &&
      boundary.high === 0 &&
      lights?.results.length === 2 &&
      lights.results.every((r) => r.groups === 1 && r.maxStep < 0.18 && r.normal === 1 && !r.depthErrors) &&
      scenicViews.length === 6 &&
      scenicViews.every((n) => n === 0) &&
      railViews.length === 6 &&
      railViews.every((n) => n === 0) &&
      railStops.length > 0 &&
      railStops.every((r) => r.grounded && !r.lost && r.edge > 0.429 && r.edge < 1) &&
      edges.views > 0 &&
      edges.holes === 0,
    'Check snow coverage, the river, village foundations and perimeter.',
  )
  assert(
    shadowFrames > lightFrames &&
      lightFrames > 0 &&
      shadowRuns.every(({ data: d }) => d.frames > 0 && d.frames === d.correctPasses && d.reference) &&
      waiting.frames > 0 &&
      waiting.separation > 0.85 &&
      waiting.step < 0.25 &&
      waiting.drift < 0.001,
    'Check shadow passes, lightweight mode and companions.',
  )
  assert(
    !bends.failures.length &&
      bends.rows.every((r) => r.result === 'reached') &&
      [2, 3, 4, 5, 6, 7, 8, 9, 19, 20].every((step) => byStep[step] > 0) &&
      bends.control.drag &&
      bends.control.joystick &&
      Object.values(bends.control).every(Boolean),
    'Check forward movement and manual steering.',
  )
  assert(
    mouse.log.length >= 8 &&
      turn.radians > Math.PI * 2 &&
      mouse.log.some(({ data }) => data?.prevented || data === '浏览器未请求菜单') &&
      photoSize[0] === 1920 &&
      photoSize[1] === 1080 &&
      rotation.log.length >= 4 &&
      rotation.log.every(({ data }) => data === true),
    'Check mouse lock, camera, touch controls and rotation.',
  )
  assert(
    loudness.log.some(({ data }) => data === true) &&
      [tracks.travel, tracks.finale].every((t) => t.peakDb < -2 && t.rmsDb > -23.5 && t.rmsDb < -18) &&
      Object.keys(effects).length >= 11 &&
      Object.values(effects).every((e) => e.peakDb > -26 && e.peakDb < -2) &&
      mix.loud.peakDb > -3 &&
      mix.loud.peakDb < -1 &&
      mix.silent.peakDb === -180,
    'Check sound preferences and offline audio levels.',
  )
  assert(
    returns?.ok &&
      !returns.errors.length &&
      !returns.network.length &&
      returns.log.at(-1).data.sha256 === sha256 &&
      returns.log.at(-1).data.crossed === 4 &&
      takeoffs.length === 9 &&
      takeoffs.every((t) => t.ok && t.air > 0.68 && t.biggestRise <= t.dt * 6.47),
    'Check bridge returns and paper wing takeoff.',
  )
  assert(
    complete?.ok &&
      !complete.errors.length &&
      !complete.network.length &&
      complete.log.at(-1).data.sha256 === sha256,
    'Run npm run test:complete for this release.',
  )
  assert(
    startup?.ok &&
      startup.sha256 === sha256 &&
      standalone?.ok &&
      standalone.log[0].data.sha256 === sha256 &&
      standalone.log[0].data.files === 1,
    'Run npm run test:startup for this release.',
  )
  assert(
    reentry.ok && reentry.log.at(-1).data.release === sha256,
    'Run npm run test:reentry for this release.',
  )
  assert(localResume.ok && localResume.release === sha256, 'Run npm run test:resume for this release.')
  assert(
    restart?.ok &&
      !restart.external.length &&
      !restart.errors.length &&
      restart.release === sha256 &&
      restart.runs.length === 8 &&
      restart.runs.every((run, i) => run.start === (i === 0 ? 0 : restart.runs[i - 1].end)) &&
      restart.runs.at(-1).end === 21,
    'Run npm run test:restart for this release.',
  )
  assert(suite.tests.some((t) => t.script === 'tests/precision.mjs') && precision.ok)
  assert(
    suite.tests.some((t) => t.script === 'tests/pixels.mjs') &&
      cross.tests.filter((t) => t.script === 'tests/pixels.mjs').length === 3 &&
      pixels.every((p) => p.样本 === 31 && p.失败 === 0),
    'Finish the viewport tests for all four browsers.',
  )
  assert.deepEqual([...new Set(cross.tests.map((t) => t.engine))].sort(), ['chromium', 'firefox', 'webkit'])
  assert(
    legacy.ok && legacy.cases.length === 9 && legacy.sha256 === sha256,
    'Run npm run test:legacy for this release.',
  )
  assert(
    flight.ok && score.ok && lens.ok && layout.errors.length === 0 && layout.clips.length === 0,
    'Finish photo, sound, flight and display checks.',
  )
  assert(
    reel.release === sha256 &&
      createHash('sha256')
        .update(await fs.readFile('release/' + video))
        .digest('hex') === reel.sha256,
    'Run npm run reel for this release.',
  )
}
if (!preview)
  for (const result of [suite, cross]) {
    assert.equal(result.ok, true, 'Finish both test suites before exporting the guide.')
    assert.equal(result.release, sha256, 'Tests must match the game being packaged.')
    assert(result.tests.every((x) => x.exit === 0))
  }
assert.equal(reel.bytes, (await fs.stat('release/' + video)).size)
const browsers = []
for (const [engine, log, mode] of [
  ['Edge', 'journey', '键鼠 · 完整演出'],
  ['Edge', 'tap', '模拟触屏 · 可跳过演出'],
  ...cross.tests
    .filter((t) => t.script === 'tests/acceptance.mjs')
    .map((t) => [t.engine, 'compat/' + t.engine + '/fast', '键鼠 · 跳过演出']),
]) {
  let run
  try {
    run = await read(log + '/log')
  } catch (e) {
    if (preview) continue
    throw e
  }
  if (!preview) assert(run.ok && !run.errors.length && !run.network.length, log)
  const prefix = engine === 'Edge' ? '' : 'compat/' + engine + '/'
  const technical = await Promise.all(['music/log', 'portrait/log'].map((s) => readCheck(prefix + s)))
  if (!preview) assert(technical.every((o) => o?.ok && !o.errors.length && !o.network.length))
  browsers.push({
    声音: technical[0]?.log,
    照片: technical[1]?.log,
    engine,
    version: run.engine,
    mode,
    ok: run.ok,
    errors: run.errors.length,
    network: run.network.length,
    warnings: [
      ...new Set(
        [...(run.warnings || []), ...technical.flatMap((check) => check?.warnings || [])].map(
          (m) => m.split('file:///')[0],
        ),
      ),
    ],
  })
}
const measurements = {
  地图: {
    外框米: [270, 200],
    通关后连通地表估算平方米: routes.area,
    采样间距米: 0.5,
    起点XZ米: [-100, 36],
    最低采样高度米: -0.25,
    最大相邻高差米: 0.497,
    说明: '通关、三枚邮票及一组已接好的叶桥条件下，按地形与碰撞体求高度，从树洞邮局沿网格四邻统计连通投影。每格只计一次，未分别累计桥上桥下，也未模拟跳跃和滑翔。',
  },
  路线: {
    主线点: routes.out.length,
    支线点: new Set(routes.other.map((r) => r.target.join())).size,
    支线测试次数: routes.other.length,
    起点地标: leafStops,
    叶印: leafCount,
    叶印路线: routes.extra.length,
    桥形通行: routes.checked,
    失败: routeFailures,
  },
  地形: { 通过: terrain.passed, 总数: terrain.total, 细项: terrain.counts },
  碰撞: contacts && {
    实体核对数: checkedSolids,
    其中旋转实体: oriented,
    顶面射线: rayTests,
    模型与碰撞不符: mismatchCount,
    用例: contacts.total,
    失败: contacts.bad.length,
    分组: counts,
    纸飞机表面: plane,
    机翼边缘: rim,
    起跳连续性: takeoffs,
    支撑面复测: stand,
    河岸冰沿: ice,
    走跑跳抽样: sweep,
    说明: '按模型矩阵核对符合尺寸和位置条件的地标、平台和地面实体。走跑跳抽样中 runs 为起步次数，steps 为模拟更新步数，rescues 为触发落水等安全回退的次数。',
  },
  共读翻页: pages,
  星灯河与积雪: surface && {
    视角: winterViews.length,
    地表遮挡检查: cutaways.length,
    雪坡褐色像素: snowEntries['terrace brown'],
    河面高度米: surface.river,
    河面两帧变化像素: river.running,
    静音海同水位区块: surface.sea,
    地表区块: surface.cells,
    抬高区块: surface.raised,
    外围村落房基: surface.homes,
    悬空房基: surface.floating,
    俯视覆盖像素: surface.coverage,
    俯视缺口像素: surface.missing,
    共面重叠检查: surface.checked,
    重叠: surface.overlaps.length,
    护栏: boundary,
    灯串: lights,
    灯柱与树干机位: scenicViews.length,
    灯柱与树干误裁像素: scenicViews.reduce((sum, n) => sum + n, 0),
    护栏近景机位: railViews.length,
    护栏误裁像素: railViews.reduce((sum, n) => sum + n, 0),
    冲向护栏: railStops?.length,
    边缘俯视: edges,
  },
  连续阴影: shadow && {
    场景: shadowRuns.length,
    总帧数: shadowFrames,
    动态阴影帧数: shadowFrames - lightFrames,
    轻量画质帧数: lightFrames,
    分项: Object.fromEntries(shadowRuns.map(({ title, data }) => [title, data])),
    伙伴站位: waiting,
    说明: '标准和高清画质逐帧检查角色投影，轻量画质只保留脚下阴影。伙伴站位另行采样，不计入阴影总帧数。',
  },
  行走: {
    模拟帧率: walking.runs.map((r) => r.fps).sort((a, b) => a - b),
    每次行走段数: walking.runs.map((r) => r.stages.length),
    技能测试: walking.abilities.length,
    失败: walking.failures.length,
  },
  转向: { 样本: steering.rows.length, 失败: steering.failures.length },
  前进辅助: bends && {
    样本: bends.rows.length,
    失败: bends.failures.length,
    按主线步骤: byStep,
    折角返回: bends.rows.filter((r) => r.via === 'stamp').length,
    地图返回: bends.rows.filter((r) => r.via === 'map').length,
    发行版过桥: returns?.log.at(-1)?.data,
    自由转向: bends.control,
  },
  鼠标: mouse && {
    分组: mouse.log.length,
    原生锁定转向弧度: turn?.radians,
    相机照片像素: photoSize,
    记录: mouse.log,
  },
  音量: loudness && {
    默认百分比: 80,
    调节步长百分比: 1,
    单位: '双声道采样峰值和均方根电平，单位 dBFS。零信号按 -180 dBFS 记录。未测扬声器声压。',
    默认音量全曲: tracks,
    默认音量音效: effects,
    三秒混合满音量: mix?.loud,
    三秒混合零音量: mix?.silent,
  },
  四人同框: {
    样本: framing.rows.filter((r) => r.step !== 10).length,
    失败: framing.failures.filter((r) => r.step !== 10).length,
  },
  电台开关: {
    样本: framing.rows.filter((r) => r.step === 10).length,
    失败: framing.failures.filter((r) => r.step === 10).length,
  },
  同行: party.log[0].data,
  合照取景: groupView,
  就近提示: cues?.log,
  年份可见性: year && { 逐格检查数: yearSamples, 机位与时刻: year },
  书山与台阶: {
    过书缝: crossings?.length,
    落地和脱困: falls?.length,
    站姿和步态: stride?.summary.length,
    动作帧数: stride?.frames,
    动作异常: stride?.failures.length,
  },
  视野: {
    跟随镜头路线: sightRuns,
    蓝晶雪林视角: crystals?.length,
    蓝晶雪林最低可见比例百分比: crystals && Math.min(...crystals.map((r) => r.ratio)),
    地面: cam.angles.length,
    飞行: cam.rides.length,
    环绕位置: orbits.length,
    环绕帧: orbits.reduce((n, r) => n + r.frames, 0),
    近景顶点检查: orbits.reduce((n, r) => n + r.vertices, 0),
    角色被裁切部件: orbits.reduce((n, r) => n + r.clippedParts, 0),
    最低角色可见比例百分比: Math.min(...cam.angles.concat(cam.rides).map((a) => a.ratio)),
  },
  本地续玩: localResume.rows,
  重启续玩: restart?.runs,
  画布像素: pixels,
  同路径续玩与存储: legacy?.cases,
  机翼站位: flight?.log[0].data,
  启动与相机: layout,
  离线全收集: complete?.log.at(-1)?.data,
  关闭WebGL后重试: startup?.sizes,
  隔离目录仅单文件: standalone?.log[0].data,
  多次进出: reentry.log,
  布局: {
    面板: panels.samples,
    异常: panels.problems.length,
    提示: status.samples,
    提示异常: status.bad.length,
    标记: markers.reduce((n, x) => n + x.checks, 0),
    标记异常: markers.reduce((n, x) => n + x.problems.length, 0),
    触摸异常: touch.length,
    转屏与中断: rotation?.log,
    画板: board.length,
    格子边缘落笔: precision.log.find((item) => item.title.includes('逐格点')).data,
  },
  画质: { 本机无头测试首次渲染毫秒: speedLog.log[0].data, 抽样: speed, 自适应: quality },
}
const data = {
  version: '1.0.7',
  game,
  bytes: bytes.length,
  sha256,
  video: reel,
  environment:
    'Windows · 独立浏览器上下文 · 本地 HTML 离线验收，内部专项使用同源码的测试构建。帧率仅代表本机抽样，手机与北京时间零点为模拟测试。',
  browsers,
  measurements,
  tests: [suite, cross],
}
const testDate = preview
  ? '测试中'
  : new Date(new Date(suite.time).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10).replaceAll('-', '.')
const pending = '等待这一项的测试记录。'
const count = (value) => value.toLocaleString('zh-CN')
const soundSupport = [...new Set(browsers.filter((b) => b.声音?.[0]?.data?.travel).map((b) => b.engine))]
const silentOnly = [
  ...new Set(browsers.filter((b) => b.声音?.[0]?.title.includes('没有 Web Audio')).map((b) => b.engine)),
]
const label = (name) => ({ webkit: 'WebKit', chromium: 'Chromium', firefox: 'Firefox' })[name] ?? name
const dpr = localResume.rows.map((r) => r.dpr)
const lines = [
  [
    '地图尺度',
    `地图外框为 270 × 200 米。通关后从树洞邮局出发，按半米网格和碰撞高度估算，连通地表的水平投影约为 ${count(routes.area)} 平方米。桥上桥下只计一次，不计跳跃和滑翔。`,
  ],
  [
    '完整流程',
    '在独立目录验证仅靠一个 HTML 就能离线游玩。用 Edge 走到结尾并看完 10 秒倒数与 60 秒烟花。另用模拟触屏通关，试了旋转屏幕、静音解谜和下载 1800 × 1200 明信片。',
  ],
  [
    '通关后探索',
    complete?.ok
      ? `在正式网页里从新档通关。用手帐重访地标，集齐 ${measurements.离线全收集.stamps} 张邮票和 ${measurements.离线全收集.leaves} 枚叶印，拍下围读合影。切换昼夜，换用「十二盏灯」邮戳，刷新后核对收集记录、留言和糖月亮。`
      : pending,
  ],
  [
    '地形与找路',
    `核对 ${terrain.passed} 项地形、落脚和回退情况。模拟每秒 ${measurements.行走.模拟帧率.join('、')} 帧，逐段验证主线步行。另从 ${leafStops} 个地标分别出发，检查通往 ${leafCount} 枚叶印的 ${routes.extra.length} 条引导路线。`,
  ],
  [
    '碰撞与落脚',
    contacts
      ? `核对 ${count(checkedSolids)} 个实体的外形和碰撞范围，其中 ${count(oriented)} 个带有旋转。${contacts.total} 项检查涵盖码头栏杆、树干、桥下通道和纸飞机。全图抽样中共模拟 ${count(sweep.runs)} 次走、跑或跳跃，触发 ${sweep.rescues} 次安全回退。`
      : pending,
  ],
  [
    '按住前进',
    bends
      ? `在邮局、茶雾谷、银匙、书山和共生桥两端，对准目标后只按住前进或加速跑。${count(bends.rows.length)} 组样本均抵达目标。另用正式网页取回折角邮票，从书签、地图、拍照和观景返回后分别只按前进走过弯桥。`
      : pending,
  ],
  [
    '渡口灯串',
    lights
      ? `分别在两岸往返转动镜头，共检查 ${lights.results.reduce((n, r) => n + r.samples, 0)} 次。遮住小苏时，灯泡与灯线一起淡出。恢复原角度时，整串灯重新点亮。`
      : pending,
  ],
  [
    '星灯河与积雪',
    surface && river && edges
      ? `比较同一机位的两帧河面，确认水纹在动。俯视检查地图和外围雪地的 ${count(surface.coverage)} 个像素，另从边缘 ${edges.views} 个视角向下看，样本中没有露出背景的缺口。`
      : pending,
  ],
  [
    '村落与护栏',
    surface && boundary && railStops
      ? `核对外围村落 ${surface.homes} 处房基四角与雪地的接合。检查 ${boundary.posts} 根栏柱的落脚位置，在边界取 ${count(boundary.samples)} 个样本，共做 ${railStops.length} 次正面快跑或横移靠栏，确认能在栏前停下。${railViews.length} 处贴栏俯视画面都保留了横杆和立柱。另核对四根码头灯柱、矮灯和树干的近景。`
      : pending,
  ],
  [
    '连续阴影',
    shadowRuns.length && waiting
      ? `在奔跑、跳跃、上下楼梯和站上纸飞机等 ${shadowRuns.length} 组场景中逐帧检查阴影。标准与高清画质共 ${shadowFrames - lightFrames} 帧，轻量画质 ${lightFrames} 帧。另用 ${waiting.frames} 帧检查待渡和月盘旁的伙伴让路与站位。`
      : pending,
  ],
  [
    '书山与台阶',
    stride && crossings && falls
      ? `在红蓝书面之间双向走、跑和跳，共 ${crossings.length} 次，另测 ${falls.length} 组落地与脱困。检查 ${stride.summary.length} 组站姿和步态，共 ${count(stride.frames)} 帧，核对小苏的脸、叶尖和靴子与台阶的位置。`
      : pending,
  ],
  [
    '跟随镜头',
    sightRuns && crystals
      ? `在花坛、矮灯、路牌、渡口、窗台、雪林、静音海和电台测了 ${sightRuns} 组镜头，检查自动转角、近景拉远、松键后的稳定性和信封遮挡。另在蓝晶雪林转动镜头，用 ${crystals.length} 个近景核对水晶遮挡。`
      : pending,
  ],
  [
    '角色与镜头',
    `测了 ${cam.angles.length} 个地面视角和 ${cam.rides.length} 个飞行画面。与同角度无遮挡画面比较，小苏的可见像素比例最低为 ${measurements.视野.最低角色可见比例百分比}%。在 ${orbits.length} 处绕人物转动镜头，逐帧检查叶尖、挎包和身体是否被镜头裁掉。另做了 ${measurements.同行.runs} 次过桥跟随测试，在 ${measurements.四人同框.样本} 组抵达画面里核对队伍与按钮的位置。`,
  ],
  [
    '河岸与纸翼',
    stand && ice && rim
      ? `携带露水走上 ${ice.starts} 处冰沿，分别试着返回岸上和落水获救。还从相邻冰沿侧向进入并返回 ${ice.lateral} 处。在纸飞机边缘的 ${rim.samples} 个位置静置，共检查 ${count(rim.steps)} 次物理更新。全图另有 ${count(stand.samples)} 处支撑高度复测。`
      : pending,
  ],
  [
    '场景提示',
    cues?.ok
      ? '走到麦粒的邮票、豆点的叶凳、风向标和书顶时，逐一核对提示与互动结果。接完主桥仍能前往红书签。先去折角再搭桥、从卷叶顶出发接露，这两条支线也分别测试。'
      : pending,
  ],
  [
    '合照与烟花',
    groupView && year?.length
      ? `在码头、升风台和窗台检查 ${groupView.checks} 组四人取景和 ${groupView.solo} 组单人近照。横屏、竖屏和明信片机位共取 ${year.length} 帧，读取组成「2027」的 ${yearSamples} 个方块中心像素，确认年份没有被屋顶挡住。`
      : pending,
  ],
  [
    '围读与共读',
    pages
      ? `在窗台全家福和书山双人照中，从开始翻页到书页落下取 ${pages.samples} 帧，逐像素核对书页、封面和书签的完整性。`
      : pending,
  ],
  [
    '鼠标与触屏',
    turn && photoSize
      ? `在 Edge 原生锁定下连续转向超过一整圈。共测 ${mouse.log.length} 组操作，包含全屏、左右键互动、手帐和剧情释放、切换窗口、改用触屏及锁定受限时的转向。相机中先点场景锁定，再点一次保存一张 ${photoSize.join(' × ')} 的照片。`
      : pending,
  ],
  [
    '照片与机翼',
    layout && flight?.log[0] && pixels.every((p) => p.样本)
      ? `检查 ${layout.tests} 个标题页、设置与相机布局。分别保存横竖照片，核对虚化和多次拍摄前后的进度。调整画面、拍照和返回游戏时，共做了 ${pixels.reduce((n, p) => n + p.样本, 0)} 次画布像素核对。两段飞行共采样 ${count(flight.log[0].data.reduce((n, x) => n + x.footSamples, 0))} 个鞋底位置。`
      : pending,
  ],
  [
    '配乐与音效',
    soundSupport.length
      ? `在 ${soundSupport.map(label).join('、')} 上检查配乐和音效开关、静音海、观景同步与中途加入。` +
        (silentOnly.length
          ? `本次 Windows 上的 ${silentOnly.map(label).join('、')} 测试环境没有 Web Audio 接口，实测可依靠水纹完成解谜。`
          : '')
      : pending,
  ],
  [
    '音量与静音',
    tracks && effects && mix
      ? `检查默认 80%、每次调节 1%、按 M 静音和恢复，以及旧设置的保留。用浏览器离线测量两首完整配乐和 ${Object.keys(effects).length} 种音效。满音量下叠加烟花配乐、爆响、敲击和露珠，三秒样本的峰值为 ${mix.loud.peakDb} dBFS，音量调到零时无声。`
      : pending,
  ],
  [
    '小屏与触控',
    `检查 ${count(panels.samples)} 个游戏界面布局样本、${count(status.samples)} 个通知样本与 ${count(measurements.布局.标记)} 个目标标记样本。用 ${board.length} 种窗口尺寸测试糖格放大。` +
      (rotation?.ok
        ? '在短屏上选择地标，检查前往与关闭按钮。画月时转屏、切后台或取消触控，再核对笔迹与撤销记录。快速划过糖格，立即封信，核对最后一笔和按钮触发次数。'
        : ''),
  ],
  [
    '解谜与落笔',
    `只用键盘完成扎根和调帆。在四种窗口尺寸下逐格点击糖盘边缘，${measurements.布局.格子边缘落笔} 次落笔都在正确的格子。分别验证图案撤销和文字撤销。`,
  ],
  [
    '存档与零点',
    legacy?.ok
      ? `用${legacy.legacyMode === 'html' ? '旧版网页' : '旧格式进度样本'}在同一路径核对 25 个字段。两个窗口交替写入 12 轮，检查主记录、检查点和画月草稿。另测了存储空间耗尽、损坏记录与模拟跨过零点后的继续游玩。`
      : pending,
  ],
  [
    '画面恢复',
    '循环进出观景、手帐和相机，检查场景资源计数。模拟浏览器中断图形渲染，按提示重新载入后，已取出的信仍在邮包里。' +
      (startup?.ok ? `另外在 ${startup.sizes.length} 种窗口尺寸下关闭 WebGL 检查启动提示和重试。` : ''),
  ],
  [
    '本机自动续玩',
    `在 Edge、Firefox、WebKit、Chromium 中分别新开旅程，取信后刷新原网页。检查 ${Math.min(...dpr)} 至 ${Math.max(...dpr)} 倍像素密度下的地图按钮。` +
      (restart?.ok
        ? `另用 Edge 启动 ${restart.runs.length} 次，依次核对露水、两片桥叶、桥上位置、书签、未封口的草稿、铺糖时的最后一笔和明信片上的署名选项。`
        : ''),
  ],
  [
    '浏览器',
    'Chromium、Firefox 和 WebKit 也走完了主线，使用了跳过演出的按钮。核对了读档、预览与下载。' +
      (browsers.find((b) => b.engine === 'firefox')?.warnings.some((w) => w.includes('Depth texture'))
        ? 'Firefox 提示部分显卡的阴影边缘可能略有不同。'
        : '') +
      (browsers.find((b) => b.engine === 'firefox')?.warnings.some((w) => w.includes('destination rect'))
        ? 'Firefox 在留影测试中出现渲染范围提示，已查看保存的横竖照片和合影。'
        : ''),
  ],
]
const checks =
  '<dl>' +
  (preview ? '<dt>内部预览</dt><dd>验收正在进行，以下为检查范围。</dd>' : '') +
  lines.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('') +
  '</dl>'
await fs.mkdir(path.join(base, dir), { recursive: true })
if (preview)
  for (const file of [game, video]) await fs.copyFile(path.join('release', file), path.join(base, file))
const shots = [
  ['album/01-post.jpg', '01-树洞邮局', '树洞前的小邮差'],
  ['album/02-crew.jpg', '02-纸渡口', '告别三颗种子'],
  ['album/03-water.jpg', '03-茶雾谷', '在茶雾谷接露'],
  ['album/04-leaves.jpg', '04-共读书山', '书山和红书签'],
  ['album/05-glide.jpg', '05-穿过风圈', '穿过金色风圈'],
  ['album/06-ocean.jpg', '06-静音海', '听水里的敲击声'],
  ['album/07-bridge.jpg', '07-共生桥', '叶尖终于相接'],
  ['album/08-aerial.jpg', '08-桌面全景', '从上空看书桌'],
  ['album/09-window.jpg', '09-新年月亮', '窗外的新年'],
  ['album/10-dawn.jpg', '10-清晨围读', '清晨围读'],
  ['journey/08-grow.png', '11-扎根界面', '扎根长出叶桥'],
  ['journey/19-moon.png', '12-糖盘界面', '画一弯糖月亮'],
  ['album/20-smile.jpg', '13-笑一笑', '树洞前，笑一笑'],
  ['album/19-ferry.jpg', '14-四位乘客', '这次有四位乘客'],
  ['album/11-sprout.jpg', '15-叶凳', '给豆点留半片叶子'],
  ['album/12-book.jpg', '16-共读', '麦粒想读的下一页'],
]
async function photo(source, name, title) {
  const url = dir + '/' + name + path.extname(source)
  await fs.copyFile('tmp/qa/' + source, path.join(base, url))
  return `<a href="${url}" data-gallery="${name.slice(0, 2)}"><img alt="${title}" src="${url}" loading="lazy"></a>`
}
const gallery = (
  await Promise.all(
    shots.map(
      async ([source, name, title], i) =>
        `<figure>${await photo(source, name, title)}<figcaption><span>${String(i + 1).padStart(2, '0')}</span>${title}</figcaption></figure>`,
    ),
  )
).join('\n')
const models = await photo('models.png', '00-角色模型', '小苏、种子伙伴和折页')
let html = await fs.readFile('scripts/guide.html', 'utf8')
const css = await fs.readFile('scripts/guide.css', 'utf8')
html = html.replace('/** STYLES **/', () => css)
for (const [key, value] of Object.entries({
  GAME: game,
  VIDEO: video,
  SECONDS: Math.round(reel.seconds),
  TESTDATE: testDate,
  GALLERY: gallery,
  MODELS: models,
  CHECKS: checks,
}))
  html = html.replaceAll('%%' + key + '%%', () => value)
assert(!html.includes('%%') && !html.includes('/** STYLES **/'))
await fs.writeFile(path.join(base, '游戏手册.html'), html)
const details = JSON.stringify(data, null, 2)
assert(
  !/(?:file:\/\/|[a-z]:[\\/]|\\\\Users\\\\|https?:\/\/)/i.test(details),
  'Unexpected machine-specific path in public report.',
)
await fs.writeFile(path.join(base, '验收数据.json'), details + '\n')
await fs.copyFile('scripts/先读我.txt', path.join(base, '先读我.txt'))
console.log(
  base,
  sha256,
  browsers.map((b) => b.engine + ' ' + b.version),
)
