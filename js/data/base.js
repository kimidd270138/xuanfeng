/* ============================================================
 * 玄空风水系统 · 基础口径数据
 * 来源：新增资料《24山坐向详解.pdf》《坐向速记卡.pdf》
 *       《三元龙示意图.png》《玄空飞星速查表.xlsx》
 * 说明：度数为罗盘周天度数（正北 0°，顺时针）。
 *   全山界 = 山心 ±7.5°（一山 15°）；正向核心 = 山心 ±4.5°；
 *   4.5°~7.5° 为兼向（替卦）；越界为空亡。
 * ============================================================ */
(function (global) {
  'use strict';

  // 九宫：洛书方位（上南下北、左东右西）
  // row/col 为 3x3 网格坐标；palace 为八卦宫名
  const PALACES = {
    巽: { num: 4, trigram: '巽', dir: '东南', wuxing: '木', star: '四绿', pos: [0, 0] },
    离: { num: 9, trigram: '离', dir: '正南', wuxing: '火', star: '九紫', pos: [0, 1] },
    坤: { num: 2, trigram: '坤', dir: '西南', wuxing: '土', star: '二黑', pos: [0, 2] },
    震: { num: 3, trigram: '震', dir: '正东', wuxing: '木', star: '三碧', pos: [1, 0] },
    中: { num: 5, trigram: '中', dir: '中央', wuxing: '土', star: '五黄', pos: [1, 1] },
    兑: { num: 7, trigram: '兑', dir: '正西', wuxing: '金', star: '七赤', pos: [1, 2] },
    艮: { num: 8, trigram: '艮', dir: '东北', wuxing: '土', star: '八白', pos: [2, 0] },
    坎: { num: 1, trigram: '坎', dir: '正北', wuxing: '水', star: '一白', pos: [2, 1] },
    乾: { num: 6, trigram: '乾', dir: '西北', wuxing: '金', star: '六白', pos: [2, 2] }
  };

  // 24 山（顺时针；c=山心度数；p=卦宫；y=三元龙；yy=阴阳）
  // 三元龙：天=子午卯酉/乾坤艮巽；地=甲庚丙壬/辰戌丑未；人=乙辛丁癸/寅申巳亥
  const MOUNTAINS = [
    { n: '壬', c: 345, p: '坎', y: '地', yy: '阳' },
    { n: '子', c: 0,   p: '坎', y: '天', yy: '阴' },
    { n: '癸', c: 15,  p: '坎', y: '人', yy: '阴' },
    { n: '丑', c: 30,  p: '艮', y: '地', yy: '阴' },
    { n: '艮', c: 45,  p: '艮', y: '天', yy: '阳' },
    { n: '寅', c: 60,  p: '艮', y: '人', yy: '阳' },
    { n: '甲', c: 75,  p: '震', y: '地', yy: '阳' },
    { n: '卯', c: 90,  p: '震', y: '天', yy: '阴' },
    { n: '乙', c: 105, p: '震', y: '人', yy: '阴' },
    { n: '辰', c: 120, p: '巽', y: '地', yy: '阴' },
    { n: '巽', c: 135, p: '巽', y: '天', yy: '阳' },
    { n: '巳', c: 150, p: '巽', y: '人', yy: '阳' },
    { n: '丙', c: 165, p: '离', y: '地', yy: '阳' },
    { n: '午', c: 180, p: '离', y: '天', yy: '阴' },
    { n: '丁', c: 195, p: '离', y: '人', yy: '阴' },
    { n: '未', c: 210, p: '坤', y: '地', yy: '阴' },
    { n: '坤', c: 225, p: '坤', y: '天', yy: '阳' },
    { n: '申', c: 240, p: '坤', y: '人', yy: '阳' },
    { n: '庚', c: 255, p: '兑', y: '地', yy: '阳' },
    { n: '酉', c: 270, p: '兑', y: '天', yy: '阴' },
    { n: '辛', c: 285, p: '兑', y: '人', yy: '阴' },
    { n: '戌', c: 300, p: '乾', y: '地', yy: '阴' },
    { n: '乾', c: 315, p: '乾', y: '天', yy: '阳' },
    { n: '亥', c: 330, p: '乾', y: '人', yy: '阳' }
  ];

  // 补全：全山界、正向核心、对宫、卦宫信息
  MOUNTAINS.forEach((m, i) => {
    m.fullStart = (m.c - 7.5 + 360) % 360;
    m.fullEnd = (m.c + 7.5) % 360;
    m.coreStart = (m.c - 4.5 + 360) % 360;
    m.coreEnd = (m.c + 4.5) % 360;
    const opp = MOUNTAINS[(i + 12) % 24];
    m.opposite = opp.n;
    m.palace = PALACES[m.p];
  });

  // 三元九运（通用历法口径；八运 2004-2023、九运 2024-2043 与龙老师资料一致）
  const YUN = [
    { yun: 1, start: 1864, end: 1883, star: 1, name: '一白贪狼' },
    { yun: 2, start: 1884, end: 1903, star: 2, name: '二黑巨门' },
    { yun: 3, start: 1904, end: 1923, star: 3, name: '三碧禄存' },
    { yun: 4, start: 1924, end: 1943, star: 4, name: '四绿文曲' },
    { yun: 5, start: 1944, end: 1963, star: 5, name: '五黄廉贞' },
    { yun: 6, start: 1964, end: 1983, star: 6, name: '六白武曲' },
    { yun: 7, start: 1984, end: 2003, star: 7, name: '七赤破军' },
    { yun: 8, start: 2004, end: 2023, star: 8, name: '八白左辅' },
    { yun: 9, start: 2024, end: 2043, star: 9, name: '九紫右弼' }
  ];

  // 九星（吉凶据《风水课6月7月》九运含义；6 为“凶吉参半，看配什么数”）
  const STARS = {
    1: { name: '一白贪狼', wuxing: '水', trigram: '坎', dir: '正北', ji: '吉', note: '官星、文昌；退运则为贼/病（肾耳生殖）' },
    2: { name: '二黑巨门', wuxing: '土', trigram: '坤', dir: '西南', ji: '凶', note: '病符；主疾病、肠胃、孕妇' },
    3: { name: '三碧禄存', wuxing: '木', trigram: '震', dir: '正东', ji: '凶', note: '蚩尤/贼星；是非、争讼、官非、盗贼' },
    4: { name: '四绿文曲', wuxing: '木', trigram: '巽', dir: '东南', ji: '半吉', note: '文昌、照星；退运主风疾、淫荡' },
    5: { name: '五黄廉贞', wuxing: '土', trigram: '中', dir: '中央', ji: '凶', note: '五鬼/死符；死亡、血光、癌症、破产' },
    6: { name: '六白武曲', wuxing: '金', trigram: '乾', dir: '西北', ji: '参半', note: '运星，吉凶看搭配；遇5为五鬼六害，遇8发横财' },
    7: { name: '七赤破军', wuxing: '金', trigram: '兑', dir: '正西', ji: '凶', note: '口舌、桃花、盗贼；退运主肺病、手术' },
    8: { name: '八白左辅', wuxing: '土', trigram: '艮', dir: '东北', ji: '吉', note: '财星、太后；主地产、运输、金融、人丁' },
    9: { name: '九紫右弼', wuxing: '火', trigram: '离', dir: '正南', ji: '吉', note: '喜庆、光明、姻缘；退运主眼疾、心血' }
  };

  // 顺逆口径一：三元龙阴阳（《24山坐向详解》《三元龙示意图》）
  // 阳顺阴逆；用于山星/向星入中后的飞布（坐山/向首元龙）
  const SANYUAN_YINYANG = {
    天: { 阳: ['乾', '坤', '艮', '巽'], 阴: ['子', '午', '卯', '酉'] },
    地: { 阳: ['甲', '庚', '丙', '壬'], 阴: ['辰', '戌', '丑', '未'] },
    人: { 阳: ['寅', '申', '巳', '亥'], 阴: ['乙', '辛', '丁', '癸'] }
  };

  // 顺逆口径二：九星挨星阴阳（《玄空飞星速查表·九星挨星阴阳》）
  // 阳顺阴逆：4/6/8 阳，1/2/3/7/9 阴，5 无定（随所临之卦寄宫）
  const STAR_YINYANG = {
    1: '阴', 2: '阴', 3: '阴', 4: '阳', 5: '无定',
    6: '阳', 7: '阴', 8: '阳', 9: '阴'
  };

  // 洛书飞星轨迹（入中后顺飞的宫位顺序）：中→乾→兑→艮→离→坎→坤→震→巽
  // 即数字按此顺序落宫（顺飞）；逆飞反向。
  const FLY_ORDER = ['中', '乾', '兑', '艮', '离', '坎', '坤', '震', '巽'];

  // 二十四山按度数查找
  function mountainAt(deg) {
    const d = ((deg % 360) + 360) % 360;
    for (const m of MOUNTAINS) {
      // 处理跨 0° 的山（子：352.5~7.5）
      if (m.fullStart > m.fullEnd) {
        if (d >= m.fullStart || d <= m.fullEnd) return m;
      } else if (d >= m.fullStart && d <= m.fullEnd) {
        return m;
      }
    }
    return null; // 空亡/出卦
  }

  // 正向/兼向判定
  function orientationKind(deg) {
    const m = mountainAt(deg);
    if (!m) return { kind: '空亡/出卦', mountain: null };
    const d = ((deg % 360) + 360) % 360;
    let dist = Math.min(Math.abs(d - m.c), 360 - Math.abs(d - m.c));
    if (dist <= 4.5) return { kind: '正向', mountain: m, dist };
    if (dist <= 7.5) return { kind: '兼向(替卦)', mountain: m, dist };
    return { kind: '出卦骑线(空亡)', mountain: m, dist };
  }

  function yunOf(year) {
    return YUN.find(y => year >= y.start && year <= y.end) || null;
  }

  global.FS = global.FS || {};
  Object.assign(global.FS, {
    PALACES, MOUNTAINS, YUN, STARS,
    SANYUAN_YINYANG, STAR_YINYANG, FLY_ORDER,
    mountainAt, orientationKind, yunOf
  });
})(window);
