/* ===== فقاعات — data المستويات =====
   كل صف عبارة عن نص: الصفوف الزوجية 9 فقاعات، والفردية 8.
   الحروف: R أحمر، O برتقالي، Y أصفر، G أخضر، B أزرق، P بنفسجي، . فاضي
*/
(function () {
  var LEVELS = [
    {
      id: 1, name: 'البداية', shots: 30, target: 100, dropEvery: 12,
      grid: [
        '..BBBBB..',
        '.RGGGGR.',
        '..BBBBB..'
      ]
    },
    {
      id: 2, name: 'صفوف', shots: 30, target: 200, dropEvery: 11,
      grid: [
        'RRRBBBRRR',
        'GGGGGGGG',
        'BBBRRRBBB',
        '.GGGGGG.'
      ]
    },
    {
      id: 3, name: 'الهرم', shots: 28, target: 150, dropEvery: 10,
      grid: [
        '....R....',
        '..BBB...',
        '..GGGGG..',
        'RRRRRRRR',
        'BBBBBBBBB'
      ]
    },
    {
      id: 4, name: 'ألوان جديدة', shots: 28, target: 200, dropEvery: 10,
      grid: [
        'RRBBGGYY.',
        'BBGGYYRR',
        'GGYYRRBB.',
        'YYRRBBGG'
      ]
    },
    {
      id: 5, name: 'الأعمدة', shots: 26, target: 150, dropEvery: 9,
      grid: [
        'RR.BB.GG.',
        'RR.BB.GG',
        'RR.BB.GG.',
        'RR.BB.GG',
        'YY.YY.YY.'
      ]
    },
    {
      id: 6, name: 'القوس', shots: 26, target: 130, dropEvery: 9,
      grid: [
        '..RRRRR..',
        '.RGGGGR.',
        'YG.....GY',
        'BB....BB'
      ]
    },
    {
      id: 7, name: 'العيون', shots: 26, target: 100, dropEvery: 9,
      grid: [
        '..BB.BB..',
        '.B....B.',
        '.B.GYG..B',
        '.B....B.',
        '..BB.BB..'
      ]
    },
    {
      id: 8, name: 'السلم', shots: 25, target: 110, dropEvery: 8,
      grid: [
        'RR.......',
        '.RR.....',
        '..GGG....',
        '...GGG..',
        '....BBB..',
        '....BBB.'
      ]
    },
    {
      id: 9, name: 'القلب', shots: 25, target: 120, dropEvery: 8,
      grid: [
        '..RR.RR..',
        '.RYYYYR.',
        '..RYYYR..',
        '...RRR..',
        '....P....'
      ]
    },
    {
      id: 10, name: 'الجزيرة', shots: 26, target: 220, dropEvery: 8,
      grid: [
        'BBBBBBBBB',
        'B......B',
        'B.RRRRR.B',
        'B.RYYR.B',
        'B.......B',
        'B......B',
        'BBBBBBBBB'
      ]
    },
    {
      id: 11, name: 'المعين', shots: 25, target: 150, dropEvery: 8,
      grid: [
        '....B....',
        '..BGB...',
        '..BGGGB..',
        '.BGGPGB.',
        '..BGGGB..',
        '..BGB...',
        '....B....'
      ]
    },
    {
      id: 12, name: 'الخطوط', shots: 26, target: 250, dropEvery: 8,
      grid: [
        'RRRRRRRRR',
        'YYYYYYYY',
        'GGGGGGGGG',
        'BBBBBBBB',
        'PPPPPPPPP'
      ]
    },
    {
      id: 13, name: 'الأسنان', shots: 25, target: 200, dropEvery: 7,
      grid: [
        'RRRBBBRRR',
        'R..B.B..',
        'GGGYYYGGG',
        'G..Y.Y..',
        'PPPPPPPPP'
      ]
    },
    {
      id: 14, name: 'الحصن', shots: 25, target: 200, dropEvery: 7,
      grid: [
        'RRRRRRRRR',
        'R......R',
        'R.BBBBB.R',
        'R.BGGB.R',
        'R.......R',
        'RRRRRRRR'
      ]
    },
    {
      id: 15, name: 'الحلزون', shots: 25, target: 230, dropEvery: 7,
      grid: [
        'BBBBBBBBB',
        'B......B',
        'B.RRRRR.B',
        'B.R...R.',
        'B.R.Y.R.B',
        'B.R...R.',
        'B.RRRRR.B'
      ]
    },
    {
      id: 16, name: 'الفجوات', shots: 24, target: 160, dropEvery: 7,
      grid: [
        'RR.BB.GGG',
        'RR.BB.GG',
        'Y..BB..YY',
        'Y...B..Y',
        'PPP...PPP'
      ]
    },
    {
      id: 17, name: 'الأبراج', shots: 24, target: 140, dropEvery: 6,
      grid: [
        'R.R.R.R.R',
        'R.R.R.R.',
        'R.R.R.R.R',
        'B.B.B.B.',
        'B.B.B.B.B'
      ]
    },
    {
      id: 18, name: 'العاصفة', shots: 24, target: 200, dropEvery: 6,
      grid: [
        'RYGBPRYGB',
        'GBPRYGBP',
        'YGBPRYGBP',
        'BPRYGBPR'
      ]
    },
    {
      id: 19, name: 'الضغط', shots: 24, target: 210, dropEvery: 6,
      grid: [
        'RYGBPORYG',
        'BORYGBPO',
        'GBPORYGBO',
        'PORYGBPO'
      ]
    },
    {
      id: 20, name: 'المتاهة', shots: 24, target: 235, dropEvery: 6,
      grid: [
        'BBBBBBBBB',
        'B......B',
        'B.RRRRR.B',
        'B.RP.R..',
        'B.RRRRR.B',
        'B......B',
        'BBBBBBBBB'
      ]
    },
    {
      id: 21, name: 'الحصار', shots: 23, target: 260, dropEvery: 5,
      grid: [
        'PPRRYYGGB',
        'BBGGRRYY',
        'PPRRYYGGB',
        'BBGGRRYY',
        'PPRRYYGGB'
      ]
    },
    {
      id: 22, name: 'الفوضى', shots: 23, target: 270, dropEvery: 5,
      grid: [
        'RGYBPORGY',
        'ORGYBPOR',
        'BPORGYBPO',
        'YBPORGYB',
        'GYBPORGYP'
      ]
    },
    {
      id: 23, name: 'الصخرة', shots: 22, target: 310, dropEvery: 5,
      grid: [
        'RRRRRRRRR',
        'RRRRRRRR',
        'BBBBBBBBB',
        'BBBBBBBB',
        'GGGGGGGGG',
        'GGGGGGGG'
      ]
    },
    {
      id: 24, name: 'النهاية', shots: 24, target: 320, dropEvery: 4,
      grid: [
        'ROYGBPROY',
        'GBPROYGB',
        'OYGBPROYG',
        'BPROYGBP',
        'YGBPROYGB',
        'PROYGBPR'
      ]
    }
  ];

  // فحص سريع للشبكات: طول كل صف لازم يكون 9 أو 8 حسب مكانه
  LEVELS.forEach(function (lv) {
    lv.grid.forEach(function (row, i) {
      var want = i % 2 === 0 ? 9 : 8;
      if (row.length !== want) {
        throw new Error('مستوى ' + lv.id + ' صف ' + i + ': طول ' + row.length + ' والمطلوب ' + want);
      }
    });
    var seen = {};
    lv.grid.join('').split('').forEach(function (ch) {
      if (ch !== '.') seen[ch] = 1;
    });
    lv.colors = Object.keys(seen).sort();
    lv.total = lv.grid.join('').split('').filter(function (c) { return c !== '.'; }).length;
  });

  window.LEVELS = LEVELS;
})();
