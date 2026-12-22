import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAuthenticity } from '../pipeline/lib/authenticity.mjs';

const ex = (r) => checkAuthenticity({ steps: [], ...r }).excluded;

test('shortcut / light / appliance / variant words exclude (Simplified)', () => {
  assert.ok(ex({ title_zh: '懒人快手麻婆豆腐' }));
  assert.ok(ex({ title_zh: '麻婆豆腐', text_zh: '减脂低卡版本' }));
  assert.ok(ex({ title_zh: '红烧肉', steps: [{ zh: '放入微波炉加热' }] }));
  assert.ok(ex({ title_zh: '空气炸锅版烤鸭' }));
  assert.ok(ex({ title_zh: '素食版宫保鸡丁' }));
  assert.ok(ex({ title_zh: '宫保鸡丁改良版' }));
  assert.ok(ex({ title_zh: '简易红烧肉' }));
  assert.ok(ex({ title_zh: '代替猪肉的麻婆豆腐' }));
  assert.ok(ex({ title_zh: '红烧肉', title_ja: '時短 紅焼肉' }));
});

test('Traditional spellings are excluded too', () => {
  assert.ok(ex({ title_zh: '懶人快手滷肉飯' }));
  assert.ok(ex({ title_zh: '滷肉飯', text_zh: '減脂低卡' }));
  assert.ok(ex({ title_zh: '簡易紅燒肉' }));
  assert.ok(ex({ title_zh: '紅燒肉', steps: [{ zh: '放入微波爐' }] }));
});

test('Japanese shortcut wording excludes', () => {
  assert.ok(ex({ title_ja: '簡単ヘルシー麻婆豆腐', title_zh: '麻婆豆腐' }));
  assert.ok(ex({ title_ja: '麻婆豆腐', title_zh: '麻婆豆腐', steps: [{ ja: 'レンジで3分加熱する' }] }));
  assert.ok(ex({ title_ja: 'アレンジ回鍋肉', title_zh: '回锅肉' }));
});

test('false positives: traditional dishes must NOT be excluded', () => {
  assert.ok(!ex({ title_ja: '素鵞（精進の鵞鳥）', title_zh: '素烧鹅', text_zh: '清淡的传统素菜，做法并不简单，但步骤清晰。' }));
  assert.ok(!ex({ title_zh: '清淡白切鸡' }));
  assert.ok(!ex({ title_zh: '麻婆豆腐', text_zh: '看似简单，实则讲究火候。' }));
  assert.ok(!ex({ title_zh: '素什锦' }));
  assert.ok(!ex({ title_zh: '東坡肉', text_zh: '传统名菜，历史上曾有人用鸭肉代替猪肉。' }));
  assert.ok(!ex({ title_zh: '清炖狮子头', text_ja: '淡白で清淡な味わい。' }));
});

test('notes_alt is never scanned', () => {
  assert.ok(!ex({ title_zh: '麻婆豆腐', notes_alt: ['代替: 微波炉可用', '素食版: 用香菇'] }));
});

test('mainland (Simplified) shortcut / simplified / substitute wording is excluded', () => {
  assert.ok(ex({ title_zh: '简便红烧肉' }));
  assert.ok(ex({ title_zh: '省事红烧肉', text_zh: '厨房小白也能做' }));
  assert.ok(ex({ title_zh: '30分钟红烧肉' }));
  assert.ok(ex({ title_zh: '免炸锅包肉' }));
  assert.ok(ex({ title_zh: '一锅出排骨饭' }));
  assert.ok(ex({ title_zh: '烤鸡', steps: [{ zh: '放入气炸锅180度烤20分钟' }] }));
  assert.ok(ex({ title_zh: '红烧肉', steps: [{ zh: '倒入电压力锅，按煮肉键' }] }));
  assert.ok(ex({ title_zh: '佛跳墙', text_zh: '平价版做法，用猪蹄代替鲍鱼' }));
  assert.ok(ex({ title_zh: '麻婆豆腐', text_zh: '用预制菜料包加热即可' }));
  assert.ok(ex({ title_zh: '网红爆款麻辣烫' }));
  assert.ok(ex({ title_zh: '少油版宫保鸡丁' }));
  assert.ok(ex({ title_zh: '零卡控糖红烧肉' }));
  assert.ok(ex({ title_zh: '升级版宫保鸡丁' }));
  assert.ok(ex({ title_zh: '平替版东坡肉' }));
});

test('mainland false positives: ordinary traditional wording is NOT excluded', () => {
  assert.ok(!ex({ title_zh: '小白菜炒香菇' }), '小白菜 is pak choi, not 小白');
  assert.ok(!ex({ title_zh: '炒青菜', steps: [{ zh: '锅中少油烧热，下蒜末爆香' }] }), '少油 inside a step is ordinary cooking language');
  assert.ok(!ex({ title_zh: '家常豆腐' }), '家常 is a classic category, not a shortcut');
  assert.ok(!ex({ title_zh: '仿膳豌豆黄' }), '仿膳 is a heritage imperial-kitchen name');
  assert.ok(!ex({ title_zh: '红烧肉', steps: [{ zh: '小火焖煮30分钟至软烂' }] }), 'minutes inside a step');
  assert.ok(!ex({ title_zh: '东坡肉', text_zh: '传统名菜，做法看似简单，用料讲究。' }));
  assert.ok(!ex({ title_zh: '冰糖肘子', steps: [{ zh: '砂锅中加水，大火烧开转小火炖两小时' }] }));
  assert.ok(!ex({ title_zh: '梅菜扣肉', steps: [{ zh: '上锅蒸一小时' }] }));
  assert.ok(!ex({ title_zh: '红烧肉', title_ja: '紅焼肉', notes_alt: ['可用电压力锅缩短时间', '平价版可用猪肋排'] }), 'notes_alt is never scanned');
  assert.ok(!ex({ title_zh: '佛跳墙', text_zh: '清代名菜，福州传统宴席压轴汤品。' }));
});
