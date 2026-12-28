import assert from 'node:assert/strict'

export function verify(name, rows, source) {
  assert.ok(rows.length, '没有生成测试数据')
  for (const row of rows) if (['network', 'error'].includes(row.name)) assert.fail(row.name + ' ' + row.value)
  const get = (label) => {
    const entry = rows.find((x) => x.name === label)
    assert.ok(entry, '缺少记录 ' + label)
    return entry.value
  }
  switch (name) {
    case 'first':
      for (const device of ['phone', 'desktop', 'landscape']) {
        const arrived = get(device + ' arrived=true')
        const settled = get(device + ' settled')
        assert.equal(get(device + ' play').index, 0)
        assert.equal(get(device + ' depart').stored, 1)
        assert.ok(settled.savedAt?.[2] >= 26.45, device + ' 取信后位置仍在门边')
        if (source) {
          if (device !== 'desktop') assert.ok(arrived.xyz[2] < 25, device + ' 测试角色未贴到信箱')
          assert.ok(settled.down !== null && Math.abs(settled.down) < 40, device + ' 取信后视角异常')
          assert.ok(Math.abs(settled.xyz[2] - Math.max(arrived.xyz[2], 26.53)) < 0.1)
        }
        assert.equal(get(device + ' plane=true').stored, 1)
      }
      for (const { name, value } of rows) assert.deepEqual(value.blocked, [], name + ' 有按钮被遮挡')
      return '三组新档取信至登机，21 个界面状态'
    case 'clock':
      for (const ms of [-60001, -60000, -10001, -10000, -1, 0, 1, 59999, 60000]) {
        const state = get('N at ' + ms)
        const live = ms >= -60000 && ms < 60000
        assert.equal(state.on, true)
        if (source) assert.equal(state.real, live)
        if (live) assert.equal(state.seconds, ms < 0 ? String(Math.ceil(-ms / 1000)) : '')
        else assert.ok(Number(state.seconds) >= 8 && Number(state.seconds) <= 10)
      }
      assert.equal(get('wait -10.001').mode, 'wait')
      assert.equal(get('wait -10.000').seconds, '10')
      assert.equal(get('last second').seconds, '1')
      assert.equal(get('at midnight').seconds, '')
      assert.equal(get('last frame').on, true)
      assert.equal(get('at end').mode, 'letter')
      assert.equal(get('at end').watched, true)
      assert.equal(get('sealed -1').focus, 'wait')
      assert.ok(get('sealed -1').buttons.includes('wait'))
      for (const t of ['sealed 0', 'cross after seal', 'sealed direct +80000']) {
        const s = get(t)
        assert.equal(s.mode, 'sealed')
        assert.equal(s.on, false)
        assert.equal(s.focus, 'send')
        assert.ok(!s.buttons.includes('wait'))
        assert.match(s.when, /随时/)
        assert.doesNotMatch(s.when, /等到/)
      }
      assert.equal(get('explicit replay').on, true)
      return '9 个观景时刻，守岁、封信跨零点及手动回放'
    case 'migrate':
      assert.equal(get('old-format').keys.length, 25)
      assert.match(get('same path').title, /回到书桌/)
      for (const step of ['resumed', 'reloaded'])
        assert.deepEqual(get(step), { fields: 25, checkpoint: true })
      assert.ok(get('updated draft').retained)
      const draft = get('old-format').draft
      const { lit, ...rest } = get('reopen desk')
      assert.deepEqual(rest, draft)
      assert.ok(lit > 0)
      assert.ok(get('sealed letter').includes(get('old-format').wish))
      assert.equal(get('card').stamp, 'use-4')
      assert.equal(get('card').print, true)
      return (
        (get('old-format').origin === 'html' ? '旧版页面' : '旧版格式样本') +
        '同路径续玩、25 个字段与检查点、新版修改后重载'
      )
    case 'damage':
      for (const key of [
        'truncated',
        'missing',
        'invalidText',
        'invalidMask',
        'invalidFlags',
        'invalidDraft',
        'invalidRoute',
      ])
        assert.equal(get(key).restored, true)
      assert.equal(get('omittedOptional').restored, false)
      assert.deepEqual(get('both damaged'), { i: 0, stars: 0 })
      return '7 种主档异常回退、缺少可选字段的旧档、双档损坏后重新出发'
    case 'windows':
      assert.equal(rows.length, 12)
      assert.equal(
        rows.reduce((n, r) => n + r.value.verifiedRecords, 0),
        48,
      )
      assert.equal(rows.filter((r) => r.value.viaTitle).length, 2)
      return '双标签页和弹窗共 12 轮交替写入，48 次比对，2 次从冲突窗口退回标题'
    case 'quota':
      assert.ok(get('quota-actual-fill') > 0)
      assert.equal(get('A quota reached').stored, null)
      assert.match(get('A quota reached').note, /保存/)
      for (const event of ['B saved', 'A saw B save', 'A pagehide', 'B after old window closes']) {
        const value = get(event)
        assert.equal(value.stored.wish, '新窗口写入的最新祝福')
        assert.deepEqual(value.stored, value.checkpoint)
      }
      return '真实配额用尽后刷新旧窗口，新窗口的主档和检查点保留'
    case 'quota-recovery':
      assert.match(get('overflow').notice, /无法保存/)
      assert.match(get('capacity restored').notice, /恢复自动保存/)
      assert.equal(get('capacity restored').record, '容量不足时的输入')
      assert.equal(get('capacity restored').checkpoint, '容量不足时的输入')
      assert.match(get('pause').ui, /自动保存/)
      for (const stage of ['subsequent edit', 'pause', 'reopen']) {
        const data = get(stage)
        if (source) assert.equal(data.temporary, false)
        assert.equal(data.record, '空间恢复后的输入')
        assert.equal(data.checkpoint, data.record)
      }
      assert.equal(get('reopen').wish, '空间恢复后的输入')
      return '释放存储空间后自动保存恢复，提示和重载一致'
    case 'opaque':
      assert.equal(get('new opaque preview').store, 'SecurityError')
      assert.match(get('new opaque preview').info, /临时/)
      assert.match(get('paused').note, /临时|限制|本次|本页|无法保存/)
      assert.match(get('resume in memory').task, /纸飞机/)
      assert.match(get('reload resets').task, /取出最后一封信/)
      return '禁用本地存储时可取信和内存续玩，重载恢复初始状态'
    case 'mouse':
      assert.equal(get('right after').i, 2)
      assert.equal(get('middle after').i, 3)
      assert.equal(get('right left').i, 3)
      assert.equal(get('middle left').i, 4)
      return '右键和中键不推进，左键完成接露及倾叶'
    default:
      assert.fail('未知的测试 ' + name)
  }
}
