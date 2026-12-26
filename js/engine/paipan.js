/* ============================================================
 * 玄空飞星排盘引擎（机械计算部分）
 * 口径：
 *  - 运盘：当运星入中，一律顺飞（通用，龙老师资料实例一致）。
 *  - 山星/向星：入中数取运盘对应宫；顺逆提供三种可切换口径，
 *    其中【示意图口径】为用户强调“要顶”的三元龙示意图原文：
 *      入中星 → 所在卦宫 → 该宫天元龙 → 阳顺阴逆。
 *  - 兼向/替卦：龙老师资料中替卦起星算法原文不足，本版不臆造，
 *    仅识别兼向并给出“待确认”提示。
 * ============================================================ */
(function (global) {
  'use strict';
  const FS = global.FS;

  // 洛书顺飞路径（中→乾→兑→艮→离→坎→坤→震→巽）
  const PATH = FS.FLY_ORDER;
  // 每宫在路径中的下标
  const IDX = {};
  PATH.forEach((p, i) => { IDX[p] = i; });

  // 各卦宫的天元龙（示意图：震宫天元龙=卯，等）
  const PALACE_TIANYUAN = {
    坎: { m: '子', yy: '阴' },
    艮: { m: '艮', yy: '阳' },
    震: { m: '卯', yy: '阴' },
    巽: { m: '巽', yy: '阳' },
    离: { m: '午', yy: '阴' },
    坤: { m: '坤', yy: '阳' },
    兑: { m: '酉', yy: '阴' },
    乾: { m: '乾', yy: '阳' }
  };

  // 地支→卦宫（太岁方位用）
  const ZHI_PALACE = {
    子: '坎', 丑: '艮', 寅: '艮', 卯: '震', 辰: '巽', 巳: '巽',
    午: '离', 未: '坤', 申: '坤', 酉: '兑', 戌: '乾', 亥: '乾'
  };
  const ZHI_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  function mod9(n) { return ((n - 1) % 9 + 9) % 9 + 1; }

  /**
   * 飞布：center 入中，dir='顺'|'逆'
   * 返回 { 宫名: 星数 }，九宫全部有值
   */
  function fly(center, dir) {
    const grid = {};
    for (let i = 0; i < 9; i++) {
      const palace = PATH[i];
      const val = dir === '顺' ? mod9(center + i) : mod9(center - i);
      grid[palace] = val;
    }
    return grid;
  }

  /** 运盘：当运星入中顺飞 */
  function yunPan(yunStar) {
    return fly(yunStar, '顺');
  }

  /**
   * 顺逆判定（三种口径）
   * mode:
   *  'image'  示意图：入中星所在卦宫的天元龙阴阳（默认，用户强调）
   *  'mountain' 坐山/向首自身三元龙阴阳（24山详解）
   *  'star'   Excel 九星挨星阴阳（4/6/8 顺，1/2/3/7/9 逆，5 无定）
   * 返回 {dir, basis, detail}
   */
  function decideDirection(centerStar, mountain, mode) {
    if (!FS.STARS[centerStar]) {
      return { dir: null, basis: '入中星无效', detail: `入中星=${centerStar}，无法判定顺逆（请核对坐向度数与元运）` };
    }
    if (mode === 'mountain') {
      const yy = mountain.yy; // 坐山/向首元龙阴阳
      return {
        dir: yy === '阳' ? '顺' : '逆',
        basis: '坐山/向首自身三元龙阴阳（24山详解）',
        detail: `${mountain.n}为${mountain.y}元龙，${yy}→${yy === '阳' ? '顺飞' : '逆飞'}`
      };
    }
    if (mode === 'star') {
      const yy = FS.STAR_YINYANG[centerStar];
      if (yy === '无定') {
        return { dir: null, basis: 'Excel九星挨星阴阳', detail: `${centerStar}为五黄无定，需按所临卦宫寄宫，原文未给确定规则（待确认）` };
      }
      return {
        dir: yy === '阳' ? '顺' : '逆',
        basis: 'Excel《九星挨星阴阳》',
        detail: `${centerStar}属${yy}→${yy === '阳' ? '顺飞' : '逆飞'}`
      };
    }
    // image（默认）
    const palace = FS.STARS[centerStar].trigram;
    const ty = PALACE_TIANYUAN[palace];
    return {
      dir: ty.yy === '阳' ? '顺' : '逆',
      basis: '三元龙示意图：入中星→卦宫→该宫天元龙',
      detail: `${centerStar}为${palace}宫，${palace}宫天元龙为${ty.m}，${ty.yy}→${ty.yy === '阳' ? '顺飞' : '逆飞'}`
    };
  }

  /**
   * 完整排盘
   * @param {number} zuoDeg 坐山度数（0-360）
   * @param {number} xiangDeg 向首度数（通常=坐+180）
   * @param {number} yun 元运 1-9
   * @param {string} mode 顺逆口径
   */
  function buildChart(zuoDeg, xiangDeg, yun, mode) {
    const zuo = FS.mountainAt(zuoDeg);
    const xiang = FS.mountainAt(xiangDeg);
    const zKind = FS.orientationKind(zuoDeg);
    const xKind = FS.orientationKind(xiangDeg);

    const yunGrid = yunPan(yun);
    const result = {
      yun, yunGrid,
      zuo: zuo ? { n: zuo.n, c: zuo.c, p: zuo.p, y: zuo.y, yy: zuo.yy, kind: zKind.kind, dist: zKind.dist } : null,
      xiang: xiang ? { n: xiang.n, c: xiang.c, p: xiang.p, y: xiang.y, yy: xiang.yy, kind: xKind.kind, dist: xKind.dist } : null,
      shan: null, xiangStar: null,
      warnings: []
    };

    if (!zuo || !xiang) {
      result.warnings.push('坐山或向首落在空亡/出卦区间，无法按二十四山定元龙，请核对度数。');
      return result;
    }

    // 兼向/替卦：原文算法不足
    if (zKind.kind.indexOf('兼向') >= 0 || xKind.kind.indexOf('兼向') >= 0) {
      result.warnings.push('检测到兼向（替卦）。龙老师资料中替卦起星/兼向飞星的具体算法原文不足，本版暂按正向规则试排，结果仅供参考，需用户确认替卦口径。');
    }
    if (zKind.kind.indexOf('出卦') >= 0 || xKind.kind.indexOf('出卦') >= 0) {
      result.warnings.push('坐/向出卦骑线（空亡），属凶格，需现场复核罗盘与度数。');
    }

    // 山星入中 = 运盘坐山宫数字；向星入中 = 运盘向首宫数字
    const shanCenter = yunGrid[zuo.p];
    const xiangCenter = yunGrid[xiang.p];
    const shanDir = decideDirection(shanCenter, zuo, mode);
    const xiangDir = decideDirection(xiangCenter, xiang, mode);

    result.shanCenter = shanCenter;
    result.xiangCenter = xiangCenter;
    result.shanDir = shanDir;
    result.xiangDir = xiangDir;

    if (shanDir.dir) result.shanGrid = fly(shanCenter, shanDir.dir);
    if (xiangDir.dir) result.xiangGrid = fly(xiangCenter, xiangDir.dir);

    // 格局初判（通用定义，待龙老师原文确认）
    result.pattern = detectPattern(result, yun);
    return result;
  }

  /**
   * 格局初判：旺山旺向 / 上山下水 / 双星会向 / 双星会坐
   * 仅作机械提示；最终断事以龙老师原文与案例为准。
   */
  function detectPattern(r, yun) {
    const out = { labels: [], note: '格局判定为通用玄空定义初判，龙老师资料若有专门口径以资料为准（待确认）。' };
    if (!r.shanGrid || !r.xiangGrid) return out;
    const wang = yun;
    const zuoP = r.zuo.p, xiangP = r.xiang.p;
    // 山星盘在坐山宫、向星盘在向首宫
    const shanAtZuo = r.shanGrid[zuoP];
    const xiangAtXiang = r.xiangGrid[xiangP];
    const shanAtXiang = r.shanGrid[xiangP];
    const xiangAtZuo = r.xiangGrid[zuoP];

    if (shanAtZuo === wang && xiangAtXiang === wang) out.labels.push('旺山旺向（旺星到山到向）');
    if (shanAtXiang === wang && xiangAtZuo === wang) out.labels.push('上山下水（山星旺星到向、向星旺星到山）');
    // 双星会向：山星与向星在向首宫同见旺星/当令星
    if (r.shanGrid[xiangP] === r.xiangGrid[xiangP]) out.labels.push(`双星会向（向首宫山向星同为${r.shanGrid[xiangP]}）`);
    if (r.shanGrid[zuoP] === r.xiangGrid[zuoP]) out.labels.push(`双星会坐（坐山宫山向星同为${r.shanGrid[zuoP]}）`);
    return out;
  }

  /**
   * 流年飞星（年紫白）：年星入中、顺飞。
   * 锚点：2024 甲辰三碧入中（与龙老师实例“2026 一白入中”一致）。
   * 注：此为通用年紫白推算法，龙老师资料若另有起法以资料为准（待确认）。
   */
  function liunian(year) {
    const center = mod9(3 - (year - 2024));
    const grid = fly(center, '顺');
    return { year, center, grid };
  }

  /** 太岁：年支→卦宫；岁破=对宫 */
  function taiSui(year) {
    const zhi = ZHI_ORDER[(year - 4) % 12]; // 公元4年为子年（近似）
    const palace = ZHI_PALACE[zhi];
    const opp = FS.MOUNTAINS.find(m => m.p === palace && m.y === '天');
    return {
      year, zhi, palace,
      taiSuiPalace: palace,
      suiPoPalace: FS.PALACES[palace] ? oppositePalace(palace) : null,
      note: '太岁方位按年支落宫；岁破为对宫。'
    };
  }
  function oppositePalace(p) {
    const map = { 坎: '离', 离: '坎', 震: '兑', 兑: '震', 巽: '乾', 乾: '巽', 艮: '坤', 坤: '艮' };
    return map[p];
  }

  /** 流年五黄所在宫 */
  function wuHuangOfYear(year) {
    const ln = liunian(year);
    const palace = Object.keys(ln.grid).find(k => ln.grid[k] === 5);
    return { year, palace, grid: ln.grid };
  }

  global.FS.engine = {
    fly, yunPan, decideDirection, buildChart,
    liunian, taiSui, wuHuangOfYear, PALACE_TIANYUAN, ZHI_PALACE
  };
})(window);
