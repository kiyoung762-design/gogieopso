/* =======================================================================
   고기없소 — 부위 도감 (그림 + 카드)
   · 소·돼지 그림은 전부 코드로 그린 SVG (이미지 생성 아님, 글자도 SVG <text>)
   · 몸통은 해부학 순서대로 칸칸이 나눈 격자(cell)로 칠하고, 몸통 밖으로 나간 부분은
     실루엣(clipPath)으로 잘라 낸다. 칸을 누르면 아래 카드가 바뀐다.
   · 좌표계: viewBox 0 0 420 262 — 화면 폭에 맞춰 통째로 확대/축소(반응형)
   ======================================================================= */
(function () {
  'use strict';

  var VW = 420, VH = 262;

  /* ── 동물 그림 ── */
  var FIG = {
    cow: {
      sil: 'M106,130 C100,136 98,146 102,154 C105,160 110,164 116,166 ' +
           'C124,169 132,173 140,180 L146,180 L146,204 C146,209 149,212 154,212 ' +
           'L164,212 C169,212 170,209 170,205 L170,181 C180,184 194,184 208,182 ' +
           'L240,181 L258,181 L258,205 C258,210 261,213 266,213 L276,213 ' +
           'C281,213 282,210 282,205 L282,167 C288,153 292,138 290,124 ' +
           'C289,112 284,104 276,100 C268,97 250,96 220,97 C190,98 170,99 156,102 ' +
           'C150,103 146,104 142,106 L130,110 C126,114 122,120 116,124 ' +
           'C110,127 107,128 106,130 Z',
      farLegs: ['M152,172 h17 v38 a8,8 0 0 1 -17 0 Z', 'M264,170 h17 v40 a8,8 0 0 1 -17 0 Z'],
      base: '#1b1411',
      ribs: '<g opacity=".13" stroke="#f4e3c6" stroke-width=".8" fill="none">' +'<path d="M176,120 C190,140 188,160 178,178"/><path d="M192,118 C206,140 204,162 194,180"/>' +'<path d="M208,117 C222,140 220,162 210,180"/><path d="M224,117 C238,140 236,162 226,180"/></g>',
      line: '#c0a077',
      details:
        // 뿔
        '<path d="M126,107 C120,104 118,98 121,95 C124,92 128,94 127,98" fill="none" stroke="#7d4f33" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path d="M137,105 C134,101 135,96 139,95 C143,94 145,97 143,100" fill="none" stroke="#7d4f33" stroke-width="3" stroke-linecap="round"/>' +
        // 귀
        '<ellipse cx="134" cy="116" rx="9.5" ry="5.8" transform="rotate(24 133 116)" fill="#2a1f1a" stroke="#7d4f33" stroke-width="1.8"/>' +
        // 볼
        '<ellipse cx="120" cy="146" rx="6.6" ry="4.2" fill="#e0736a" opacity=".16"/>' +
        // 눈
        '<circle cx="116" cy="130" r="3.1" fill="#e6cea3"/>' +
        '<circle cx="117.2" cy="129" r=".9" fill="#fff"/>' +
        // 콧구멍 + 입
        '<ellipse cx="104.5" cy="149" rx="2.2" ry="1.6" fill="#7d4f33" opacity=".75"/>' +
        '<path d="M107,160 q5,3 9,1" fill="none" stroke="#7d4f33" stroke-width="1.7" stroke-linecap="round"/>' +
        // 꼬리
        '<path d="M280,101 C297,103 303,113 300,124" fill="none" stroke="#7d4f33" stroke-width="3.6" stroke-linecap="round"/>' +
        '<circle cx="300" cy="127" r="4" fill="#7d4f33"/>'
    },
    pig: {
      sil: 'M108,158 C100,156 96,148 100,141 C104,134 112,131 120,130 ' +
           'C128,128 134,122 140,114 C148,104 162,98 180,95 C210,92 250,94 272,102 ' +
           'C292,110 302,124 302,142 C302,158 294,170 282,174 L282,192 ' +
           'C282,197 279,199 274,199 L264,199 C259,199 256,196 256,191 L256,175 ' +
           'L176,176 L168,192 C168,197 165,199 160,199 L150,199 ' +
           'C145,199 142,196 142,191 L142,179 C132,179 122,174 116,168 ' +
           'C112,164 108,162 108,158 Z',
      farLegs: ['M152,172 h16 v30 a8,8 0 0 1 -16 0 Z', 'M262,170 h16 v32 a8,8 0 0 1 -16 0 Z'],
      base: '#1d1513',
      ribs: '<g opacity=".13" stroke="#f4e3c6" stroke-width=".8" fill="none">' +'<path d="M176,112 C190,132 188,152 178,172"/><path d="M194,110 C208,132 206,154 196,174"/>' +'<path d="M212,110 C226,132 224,154 214,174"/></g>',
      line: '#c0a077',
      details:
        // 귀
        '<path d="M129,110 L119,97 C116,93 121,88 126,92 L141,103 Z" fill="#2a1f1a" stroke="#a2585a" stroke-width="1.8" stroke-linejoin="round"/>' +
        // 볼
        '<ellipse cx="119" cy="154" rx="6.6" ry="4.2" fill="#e0736a" opacity=".16"/>' +
        // 눈
        '<circle cx="121" cy="137" r="3.1" fill="#e6cea3"/>' +
        '<circle cx="122.2" cy="136" r=".9" fill="#fff"/>' +
        // 코
        '<ellipse cx="103" cy="147" rx="7" ry="6" fill="#2a1f1a" stroke="#a2585a" stroke-width="1.8"/>' +
        '<ellipse cx="101" cy="147" rx="1.5" ry="1.9" fill="#a2585a"/>' +
        '<ellipse cx="106" cy="147" rx="1.5" ry="1.9" fill="#a2585a"/>' +
        // 입
        '<path d="M108,158 q6,3 10,0" fill="none" stroke="#a2585a" stroke-width="1.7" stroke-linecap="round"/>' +
        // 꼬리
        '<path d="M300,126 C312,122 316,134 307,137 C301,139 297,132 302,130" fill="none" stroke="#a2585a" stroke-width="3.4" stroke-linecap="round"/>'
    }
  };

  /* 살짝 굽은 사각형 — 칸 경계가 자로 그은 듯 딱딱하지 않게 */
  function cell(x0, x1, y0, y1) {
    var w = x1 - x0, h = y1 - y0, d = Math.min(2.6, w / 9, h / 9);
    return 'M' + x0 + ',' + y0 +
      ' C' + (x0 + w * 0.32) + ',' + (y0 - d) + ' ' + (x0 + w * 0.68) + ',' + (y0 + d) + ' ' + x1 + ',' + y0 +
      ' C' + (x1 + d) + ',' + (y0 + h * 0.32) + ' ' + (x1 - d) + ',' + (y0 + h * 0.68) + ' ' + x1 + ',' + y1 +
      ' C' + (x0 + w * 0.68) + ',' + (y1 + d) + ' ' + (x0 + w * 0.32) + ',' + (y1 - d) + ' ' + x0 + ',' + y1 +
      ' C' + (x0 - d) + ',' + (y0 + h * 0.68) + ' ' + (x0 + d) + ',' + (y0 + h * 0.32) + ' ' + x0 + ',' + y0 + ' Z';
  }

  /* ── 부위 데이터 ─────────────────────────────────────────────
     c: [x0,x1,y0,y1] 칸   •  e: {x,y,rx,ry,rot} 덧그리는 영역(안쪽 살)
     r: [x,y,w,h] 둥근 사각 덧그림(다리·목) — fill 만, 테두리 없음
     a: 지시선이 닿는 점  •  l: 라벨 자리 {s:'L'|'T'|'R'|'B', x, y} */
  var CUTS = {
    beef: {
      label: '소', tabEmoji: '🐮', emoji: '🐮', title: '소 부위 도감', fig: 'cow', color: '#c54a3a',
      cuts: [
        { name: '등심', tag: '소고기의 얼굴',
          line: '한우 하면 제일 먼저 떠오르는 그 자리. 굵은 마블링이 줄줄 흐릅니다.',
          texture: '마블링 상 · 씹을수록 고소한 기름맛',
          tip: '두툼하게 썰어 겉만 진하게, 속은 살짝 핑크로. 뒤집기는 한 번만!',
          when: '첫 소고기 접대, 기념일에 한 점씩', price: '100g 2.3~3.5만원',
          color: '#795947', c: [168, 206, 94, 122], a: [186, 107], l: { s: 'T', x: 228, y: 58 } },
        { name: '안심', tag: '부드러움 끝판왕',
          line: '소 한 마리에 작은 두 덩이뿐. 이가 필요 없는 부위입니다.',
          texture: '마블링 적음 · 결이 곱고 부드러움',
          tip: '너무 익히면 퍽퍽해져요. 30초씩만 굽고 바로 접시로.',
          when: '부모님·아이와 함께, 조용한 식사', price: '100g 2.5~3.8만원',
          color: '#4e3c34', e: { x: 240, y: 133, rx: 16, ry: 6, rot: 5 }, a: [240, 133], l: { s: 'R', x: 326, y: 116 } },
        { name: '채끝', tag: '등심과 안심 사이',
          line: '등심의 풍미와 안심의 부드러움을 반씩 섞은 욕심쟁이 부위.',
          texture: '마블링 중상 · 기름지면서 부드러움',
          tip: '두께 1.5cm 정도가 황금비율. 소금만 살짝 뿌려 드세요.',
          when: '술안주보다는 식사, 스테이크파', price: '100g 2.0~3.0만원',
          color: '#654d3e', c: [206, 240, 94, 122], a: [223, 106], l: { s: 'T', x: 262, y: 58 } },
        { name: '갈비살', tag: '감칠맛 폭발',
          line: '뼈에서 바로 떼어 낸 살. 씹을수록 진한 맛이 올라옵니다.',
          texture: '마블링 중 · 결이 거칠지만 쫄깃한 감칠맛',
          tip: '센 불에 겉을 바삭하게. 핏물이 나오면 뒤집을 때예요.',
          when: '갈비집 왔으면 이건 무조건', price: '100g 2.2~3.2만원',
          color: '#6e5142', c: [170, 210, 122, 150], a: [189, 136], l: { s: 'T', x: 190, y: 58 } },
        { name: '차돌박이', tag: '얇고 기름진 한 점',
          line: '차돌처럼 흰 기름이 박힌 부위. 얇게 썰어야 진짜입니다.',
          texture: '마블링 최상 · 입에서 녹는 기름',
          tip: '한 장씩 펼쳐 10초씩. 여러 장 겹치면 기름에 잠겨요.',
          when: '된장찌개 넣기 전, 첫 점으로', price: '100g 1.6~2.6만원',
          color: '#7b6150', e: { x: 197, y: 176, rx: 20, ry: 5.5, rot: -2 }, a: [197, 176], l: { s: 'B', x: 216, y: 250 } },
        { name: '양지', tag: '국물의 왕',
          line: '구워도 맛있지만 국밥·설렁탕으로 더 유명한 부위.',
          texture: '마블링 적음 · 진한 육향, 쫄깃함',
          tip: '구울 땐 얇게 푹 익혀야 질기지 않아요.',
          when: '해장이 필요할 때', price: '100g 1.2~1.8만원',
          color: '#5b4738', c: [163, 196, 150, 181], a: [179, 164], l: { s: 'B', x: 176, y: 232 } },
        { name: '부채살', tag: '결이 예쁜 그 부위',
          line: '부채를 펼친 듯한 결. 비주얼이 먼저 반깁니다.',
          texture: '마블링 중 · 살짝 씹히는 맛',
          tip: '결 반대 방향으로 썰어야 안 질겨요.',
          when: '사진 찍고 싶은 자리', price: '100g 1.4~2.2만원',
          color: '#6a5042', c: [140, 170, 122, 150], a: [154, 136], l: { s: 'L', x: 94, y: 144 } },
        { name: '목심', tag: '담백한 실속파',
          line: '소의 목덜미. 기름은 적고 고기 맛은 진합니다.',
          texture: '마블링 적음 · 담백하고 씹는 맛',
          tip: '불을 약하게, 오래 굽지 마세요.',
          when: '고소한 기름기가 부담스러울 때', price: '100g 1.2~1.8만원',
          color: '#463830', e: { x: 142, y: 138, rx: 11, ry: 27, rot: -6 }, a: [142, 138], l: { s: 'L', x: 94, y: 118 } },
        { name: '살치살', tag: '한 마리에 한 점',
          line: '소 한 마리에서 한두 점 나오는 귀한 자리. 대신 귀하니까 비싸요.',
          texture: '마블링 최상 · 부드러움과 기름의 정점',
          tip: '손님이 오셨을 때 한 조각씩. 굽기도 짧게.',
          when: '특별한 날, 딱 한 점', price: '100g 2.5~4.0만원',
          color: '#86634e', c: [140, 168, 94, 122], a: [153, 108], l: { s: 'T', x: 146, y: 58 } },
        { name: '업진살', tag: '살얼음동동',
          line: '가슴 부위. 기름이 고기보다 많아요.',
          texture: '마블링 최상 · 기름진 감칠맛',
          tip: '두꺼우면 겉만 익혀도 충분. 마늘과 함께.',
          when: '기름진 고기를 진짜 원할 때', price: '100g 1.6~2.4만원',
          color: '#6b5040', c: [196, 232, 150, 181], a: [214, 164], l: { s: 'B', x: 250, y: 232 } },
        { name: '치마살', tag: '숨은 보석',
          line: '옆구리 살. 아는 사람만 시키는 부위입니다.',
          texture: '마블링 중 · 진하고 쫄깃한 식감',
          tip: '두툼하게, 겉은 바싹 속은 촉촉하게.',
          when: '고기 고수와 함께', price: '100g 1.4~2.0만원',
          color: '#4d3c32', c: [210, 248, 122, 150], a: [229, 136], l: { s: 'R', x: 326, y: 164 } },
        { name: '토시살', tag: '혈육의 맛',
          line: '안창살 옆, 붉은 기운이 도는 부위. 진한 맛이 특징.',
          texture: '마블링 적음 · 철분 향과 쫄깃함',
          tip: '센 불에 짧게. 익히면 수축하니 넉넉히 올리세요.',
          when: '진한 맛을 좋아하는 사람과', price: '100g 1.5~2.2만원',
          color: '#71533e', c: [232, 258, 150, 181], a: [245, 165], l: { s: 'R', x: 326, y: 216 } },
        { name: '사태', tag: '국거리·수육 담당',
          line: '소의 다리 살. 힘줄이 많아 오래 끓일수록 국물이 진해집니다.',
          texture: '마블링 거의 없음 · 힘줄의 쫄깃함',
          tip: '구이보다 국·수육. 굽는다면 얇게, 오래.',
          when: '국이나 수육을 직접 할 때', price: '100g 1.0~1.6만원',
          color: '#5e4838', r: [146, 174, 24, 38, 7], a: [158, 196], l: { s: 'B', x: 140, y: 250 } },
        { name: '설도', tag: '볼기살',
          line: '뒷다리 안쪽, 볼기살이라 부르는 자리. 살코기가 실하고 결이 곱습니다.',
          texture: '마블링 적음 · 담백한 살코기',
          tip: '불고기·장조림용. 구우면 살짝 질겨요.',
          when: '불고기감을 찾을 때', price: '100g 1.1~1.7만원',
          color: '#584439', c: [248, 292, 122, 150], a: [270, 135], l: { s: 'R', x: 326, y: 140 } },
        { name: '우둔', tag: '엉덩이살',
          line: '뒷다리 위쪽. 기름이 적고 살이 단단합니다.',
          texture: '마블링 적음 · 단단하고 진한 맛',
          tip: '얇게 썰어 살짝만. 두꺼우면 퍽퍽해요.',
          when: '가성비로 소고기 먹을 때', price: '100g 1.1~1.8만원',
          color: '#43352d', c: [240, 292, 94, 122], a: [266, 108], l: { s: 'T', x: 294, y: 58 } },
        { name: '홍두깨', tag: '뒷다리 바깥',
          line: '둥근 살덩이 모양에서 이름이 왔습니다. 육회·장조림에도 갑니다.',
          texture: '마블링 적음 · 쫄깃하고 담백',
          tip: '결 반대로 얇게 썰어 짧게.',
          when: '육회·장조림, 가성비', price: '100g 1.0~1.6만원',
          color: '#624b3b', c: [258, 292, 150, 181], a: [275, 163], l: { s: 'R', x: 326, y: 190 } },
        { name: '꾸리', tag: '어깨 앞쪽 동글살',
          line: '앞다리 위쪽의 동글동글한 살. 국거리로 많이 나갑니다.',
          texture: '마블링 적음 · 결이 굵고 쫄깃',
          tip: '오래 끓이면 부드러워져요. 구이는 얇게.',
          when: '국·찌개, 실속 구이', price: '100g 1.0~1.6만원',
          color: '#6f5644', c: [140, 163, 150, 181], a: [151, 164], l: { s: 'L', x: 94, y: 174 } }
      ],
      order: []
    },
    pork: {
      label: '돼지', tabEmoji: '🐷', emoji: '🐷', title: '돼지 부위 도감', fig: 'pig', color: '#dc9187',
      cuts: [
        { name: '삼겹살', tag: '국민 고기',
          line: '살과 기름이 세 겹. 설명이 필요 없는 그 부위.',
          texture: '기름 중상 · 고소하고 쫄깃',
          tip: '두툼하게 올리고, 기름이 흐를 때 김치 한 장 올려 드세요.',
          when: '회식, 생일, 그냥 오늘', price: '1인분 1.5~2.0만원',
          color: '#725148', c: [186, 222, 151, 178], a: [203, 165], l: { s: 'B', x: 200, y: 240 } },
        { name: '목살', tag: '고기 맛 자체',
          line: '지방보다 살집 위주. 고기 본연의 맛이 진합니다.',
          texture: '기름 중 · 탄력 있고 실한 식감',
          tip: '불을 약하게 오래. 뒤집으며 천천히 익히면 촉촉해요.',
          when: '기름진 게 부담스러운 자리', price: '1인분 1.4~1.9만원',
          color: '#5f443a', c: [134, 170, 94, 122], a: [150, 108], l: { s: 'T', x: 138, y: 58 } },
        { name: '항정살', tag: '돼지고기의 마블링',
          line: '목덜미살. 돼지고기에서 드물게 마블링이 잡히는 부위.',
          texture: '마블링 상 · 아삭하고 부드러운 반전',
          tip: '두께 있게 썰어야 식감이 살아요. 너무 익히지 마세요.',
          when: '돼지고기로 특별함을 보여주고 싶을 때', price: '1인분 1.8~2.5만원',
          color: '#79564a', c: [126, 150, 123, 150], a: [137, 136], l: { s: 'L', x: 94, y: 120 } },
        { name: '가브리살', tag: '항정살의 친구',
          line: '항정살 옆의 부드러운 살. 물량이 적어 귀합니다.',
          texture: '마블링 중상 · 부드럽고 고소',
          tip: '센 불에 겉만 빠르게. 촉촉한 속을 남기세요.',
          when: '고기집에서 눈 맞으면 바로 시키기', price: '1인분 1.8~2.4만원',
          color: '#654438', c: [150, 176, 123, 150], a: [162, 136], l: { s: 'L', x: 94, y: 144 } },
        { name: '갈매기살', tag: '부드러움의 자존심',
          line: '돼지 안심 아래. 돼지고기 중 가장 부드러운 축.',
          texture: '마블링 적음 · 결이 곱고 부드러움',
          tip: '얇게 썰어 짧게 구우면 살얼음처럼 녹아요.',
          when: '아이와 함께, 부드러운 걸 원할 때', price: '1인분 1.6~2.2만원',
          color: '#4f3930', c: [208, 232, 123, 150], a: [219, 136], l: { s: 'R', x: 326, y: 140 } },
        { name: '등갈비', tag: '손이 가는 재미',
          line: '뼈를 따라 붙은 살. 뼈에서 떼어 먹는 맛이 있습니다.',
          texture: '마블링 중 · 결이 굵고 쫄깃',
          tip: '불판 한쪽에 두고 천천히, 겉을 바싹하게.',
          when: '천천히 오래 먹는 자리', price: '1인분 1.6~2.2만원',
          color: '#6e4c40', c: [176, 208, 123, 150], a: [190, 136], l: { s: 'T', x: 182, y: 58 } },
        { name: '오겹살', tag: '삼겹살의 형님',
          line: '겹이 하나 더. 껍질까지 붙어 있어 씹는 맛이 다릅니다.',
          texture: '기름 상 · 껍질의 쫄깃함',
          tip: '껍질 쪽부터 익혀야 바삭해요.',
          when: '삼겹살이 살짝 심심할 때', price: '1인분 1.6~2.1만원',
          color: '#7b594e', c: [150, 186, 151, 178], a: [167, 165], l: { s: 'L', x: 94, y: 170 } },
        { name: '뒷고기', tag: '곱창집의 인기 메뉴',
          line: '지방과 살이 섞인 자투리 부위. 된장·고추장 양념과 찰떡.',
          texture: '기름 중상 · 양념이 배면 최고',
          tip: '양념 뒷고기는 불판을 살짝 낮추고 눌러 굽기.',
          when: '곱창집에서 마지막 한 판', price: '1인분 1.0~1.5만원',
          color: '#584238', c: [222, 256, 151, 178], a: [238, 165], l: { s: 'B', x: 250, y: 240 } },
        { name: '앞다리', tag: '불고기·찌개 단골',
          line: '어깨살. 기름이 적당히 섞여 양념이 잘 배는 부위입니다.',
          texture: '기름 중 · 씹는 맛과 부드러움 사이',
          tip: '양념 불고기·김치찌개에 최고. 구이엔 조금 질겨요.',
          when: '집에서 불고기 해 먹을 때', price: '1인분 1.0~1.5만원',
          color: '#4a352d', r: [142, 174, 26, 26, 8], a: [155, 188], l: { s: 'L', x: 94, y: 206 } },
        { name: '뒷다리', tag: '볼살·설깃이 여기',
          line: '뒷다리 통째. 부드러운 볼살, 담백한 설깃이 함께 붙어 있습니다.',
          texture: '기름 적음 · 살코기 위주, 담백',
          tip: '수육·보쌈·스테이크용. 구울 땐 얇게.',
          when: '수육·보쌈, 담백한 구이', price: '1인분 1.0~1.5만원',
          color: '#6a4439', c: [230, 298, 94, 122], r2: [256, 174, 26, 26, 8], a: [266, 110], l: { s: 'T', x: 274, y: 58 } },
        { name: '등심', tag: '담백한 등살',
          line: '등 위쪽 살. 기름이 적어 담백하고 결이 고릅니다.',
          texture: '기름 적음 · 담백하고 부드러움',
          tip: '얇게 썰어 짧게. 오래 구우면 퍽퍽해져요.',
          when: '담백한 구이, 아이와 함께', price: '1인분 1.3~1.8만원',
          color: '#795947', c: [170, 230, 94, 122], a: [200, 107], l: { s: 'T', x: 222, y: 58 } },
        { name: '안심', tag: '가장 부드러운 살',
          line: '등심 안쪽의 가느다란 살. 돼지고기에서 제일 부드럽습니다.',
          texture: '기름 거의 없음 · 결이 곱고 연함',
          tip: '센 불에 겉만. 속은 촉촉하게 남기세요.',
          when: '부드러운 걸 원할 때', price: '1인분 1.4~1.9만원',
          color: '#4e3c34', e: { x: 236, y: 128, rx: 16, ry: 6, rot: 3 }, a: [236, 128], l: { s: 'R', x: 326, y: 116 } },
        { name: '잡육', tag: '자투리 실속',
          line: '여러 부위 자투리를 모은 살. 양념 구이로 나오는 경우가 많습니다.',
          texture: '부위마다 다름 · 기름 섞임',
          tip: '된장·고추장 양념에 볶듯이. 값이 착해요.',
          when: '가볍게 한 끼, 볶음밥까지', price: '1인분 0.9~1.3만원',
          color: '#513a31', c: [232, 262, 123, 150], a: [246, 136], l: { s: 'R', x: 326, y: 164 } }
      ],
      order: []
    },
    gopchang: {
      label: '곱창·막창', tabEmoji: '🍢', emoji: '🍢', title: '곱창·막창 도감', color: '#eacc8d',
      cuts: [
        { name: '소곱창', tag: '곱의 정석',
          line: '소의 작은창. 기름이 알알이 박혀 고소함이 폭발합니다.',
          texture: '기름 최상 · 쫄깃하고 진한 맛',
          tip: '불판 가운데는 피하고 가장자리에서 천천히.',
          when: '곱창 첫 도전이라면 이걸로', price: '1인분 1.8~2.6만원' },
        { name: '대창', tag: '기름 백화점',
          line: '훨씬 크고 두툼한 창. 기름이 정말 많습니다.',
          texture: '기름 최상 · 부드럽고 진함',
          tip: '김치·부추와 같이. 마지막 볶음밥은 필수.',
          when: '곱창 고수 모임', price: '1인분 2.0~2.8만원' },
        { name: '막창', tag: '바삭함 담당',
          line: '돼지 막창은 겉이 바삭해질 때까지 굽는 게 정석.',
          texture: '쫄깃 + 바삭 · 씹는 맛',
          tip: '가위로 잘라 안쪽까지 노릇하게. 초장에 찍어 드세요.',
          when: '맥주 생각나는 저녁', price: '1인분 1.6~2.2만원' },
        { name: '염통', tag: '담백한 곁들임',
          line: '곱창집에서 은근히 인기인 부위. 쫄깃함이 매력.',
          texture: '기름 적음 · 탱글탱글',
          tip: '너무 익으면 단단해져요. 색이 변하면 바로.',
          when: '곱창과 함께 반반으로', price: '1인분 1.2~1.7만원' }
      ]
    },
    duck: {
      label: '오리', tabEmoji: '🦆', emoji: '🦆', title: '오리 도감', color: '#eacc8d',
      cuts: [
        { name: '오리 로스', tag: '담백한 기름',
          line: '불포화지방이 많은 오리고기. 기름이 고소하지만 느끼하지 않아요.',
          texture: '기름 중 · 담백하고 부드러움',
          tip: '통으로 굽다가 가위로 잘라 속까지 익히는 방식이 편해요.',
          when: '건강하게 고기 먹고 싶을 때', price: '1인분 1.5~2.0만원' },
        { name: '오리 주물럭', tag: '양념의 마법',
          line: '매콤 양념에 버무린 오리. 밥도둑입니다.',
          texture: '양념이 배어 촉촉',
          tip: '불판에 펼쳐 양념이 졸아들 때까지. 볶음밥까지 예약.',
          when: '매운 게 땡기는 날', price: '1인분 1.4~1.9만원' }
      ]
    }
  };

  var cur = { animal: 'beef', pick: { beef: '등심', pork: '삼겹살' } };
  var hostEl = null;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function byName(animal, name) {
    var sec = CUTS[animal]; if (!sec) return null;
    for (var i = 0; i < sec.cuts.length; i++) if (sec.cuts[i].name === name) return sec.cuts[i];
    return null;
  }

  /* ── 그림 ── */
  function figSVG(animal) {
    var sec = CUTS[animal], fig = FIG[sec.fig], cid = 'cutclip-' + animal, pick = cur.pick[animal];
    if (!fig) return '';

    var legs = (fig.farLegs || []).map(function (d) {
      return '<path d="' + d + '" fill="' + fig.base + '" stroke="' + fig.line + '" stroke-width="1" stroke-linejoin="round" opacity=".8"/>';
    }).join('');

    /* 칸(격자) 먼저 — 위에서 아래로, 왼쪽에서 오른쪽으로 그려 경계가 겹치며 이어지게 */
    function cls(nm) { return 'reg' + (nm === pick ? ' on' : ''); }
    var cells = sec.cuts.filter(function (c) { return c.c; })
      .sort(function (p, q) { return (p.c[2] - q.c[2]) || (p.c[0] - q.c[0]); })
      .map(function (c) {
        return '<path class="' + cls(c.name) + '" data-c="' + esc(c.name) + '" d="' + cell(c.c[0], c.c[1], c.c[2], c.c[3]) +
          '" fill="' + c.color + '" stroke="rgba(240,224,196,.5)" stroke-width="0.8" stroke-linejoin="round"/>';
      }).join('');

    /* 덧그림 — 안쪽 살(타원), 다리·목(둥근 사각) */
    var extra = sec.cuts.map(function (c) {
      var s = '';
      if (c.e) s += '<ellipse class="' + cls(c.name) + '" data-c="' + esc(c.name) + '" cx="' + c.e.x + '" cy="' + c.e.y +
        '" rx="' + c.e.rx + '" ry="' + c.e.ry + '" transform="rotate(' + (c.e.rot || 0) + ' ' + c.e.x + ' ' + c.e.y + ')"' +
        ' fill="' + c.color + '" stroke="rgba(240,224,196,.5)" stroke-width="0.8"/>';
      if (c.r) s += '<rect class="' + cls(c.name) + '" data-c="' + esc(c.name) + '" x="' + c.r[0] + '" y="' + c.r[1] +
        '" width="' + c.r[2] + '" height="' + c.r[3] + '" rx="' + (c.r[4] || 6) + '" fill="' + c.color +
        '" stroke="rgba(240,224,196,.5)" stroke-width="0.8"/>';
      if (c.r2) s += '<rect data-c="' + esc(c.name) + '" x="' + c.r2[0] + '" y="' + c.r2[1] +
        '" width="' + c.r2[2] + '" height="' + c.r2[3] + '" rx="' + (c.r2[4] || 6) + '" fill="' + c.color + '"/>';
      return s;
    }).join('');

    var halo = '', line = '', labels = '', dots = '';
    sec.cuts.forEach(function (c) {
      if (!c.a || !c.l) return;
      var ax = c.a[0], ay = c.a[1], l = c.l, d;
      if (l.s === 'L') d = 'M' + (l.x + 2) + ',' + (l.y - 4) + ' L' + (l.x + 17) + ',' + (l.y - 4) + ' ' + ax + ',' + ay;
      else if (l.s === 'R') d = 'M' + (l.x - 4) + ',' + (l.y - 4) + ' L' + (l.x - 19) + ',' + (l.y - 4) + ' ' + ax + ',' + ay;
      else if (l.s === 'B') d = 'M' + l.x + ',' + (l.y - 15) + ' L' + l.x + ',' + (l.y - 7) + ' ' + ax + ',' + ay;
      else d = 'M' + l.x + ',' + (l.y + 6) + ' L' + l.x + ',' + (l.y + 16) + ' ' + ax + ',' + ay;
      halo += '<path class="lead" d="' + d + '"/>';
      line += '<path class="lead2" d="' + d + '"/>';
      var anchor = l.s === 'L' ? 'end' : l.s === 'R' ? 'start' : 'middle';
      labels += '<text class="labtxt' + (c.name === pick ? ' on' : '') + '" data-c="' + esc(c.name) + '" x="' + l.x + '" y="' + l.y +
        '" text-anchor="' + anchor + '">' + esc(c.name) + '</text>';
      dots += '<circle class="adot" cx="' + ax + '" cy="' + ay + '" r="1.7" fill="#1b1411" stroke="' + fig.line + '" stroke-width="0.8"/>';
    });

    return '<svg class="cutfig-svg" viewBox="0 0 ' + VW + ' ' + VH + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(sec.title) + ' 그림">' +
      '<defs><clipPath id="' + cid + '"><path d="' + fig.sil + '"/></clipPath>' +
      '<pattern id="hx-' + animal + '" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
        '<line x1="0" y1="0" x2="0" y2="5" stroke="#f8e8cb" stroke-width=".55" opacity=".055"/></pattern></defs>' +
      
      legs +
      '<g clip-path="url(#' + cid + ')">' +
        '<path d="' + fig.sil + '" fill="' + fig.base + '"/>' +
        cells + extra + (fig.ribs || '') +
        '<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="url(#hx-' + animal + ')"/>' +
        '<path d="' + fig.sil + '" fill="none" stroke="#000" stroke-width="11" opacity=".16"/>' +
      '</g>' +
      '<path d="' + fig.sil + '" fill="none" stroke="' + fig.line + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      fig.details +
      '<g class="leads">' + halo + line + '</g>' +
      '<g class="labs">' + labels + '</g>' +
      '<g class="dots">' + dots + '</g>' +
      '</svg>';
  }

  /* ── 카드 ── */
  function kvHTML(c) {
    return '<div class="kv">' +
      '<div><span class="k">맛·식감</span><span class="v">' + esc(c.texture) + '</span></div>' +
      '<div><span class="k">굽기 팁</span><span class="v">' + esc(c.tip) + '</span></div>' +
      '<div><span class="k">어울림</span><span class="v">' + esc(c.when) + '</span></div>' +
      '<div><span class="k">가격대</span><span class="v gold">' + esc(c.price || '-') + '</span></div>' +
    '</div>';
  }
  function cardHTML(animal, name) {
    var c = byName(animal, name);
    if (!c) return '';
    return '<article class="cdcard" style="--cc:' + c.color + '">' +
      '<div class="cdh"><span class="cdsw"></span><b>' + esc(c.name) + '</b><span class="cdtag">' + esc(c.tag) + '</span></div>' +
      '<p class="cdline">' + esc(c.line) + '</p>' + kvHTML(c) + '</article>';
  }
  function oldCardHTML(c, color) {
    return '<article class="cutcard">' +
      '<div class="top"><span class="dot" style="background:' + color + '"></span><span class="cn">' + esc(c.name) + '</span><span class="ct">' + esc(c.tag) + '</span></div>' +
      '<p class="line">' + esc(c.line) + '</p>' + kvHTML(c) + '</article>';
  }

  function render() {
    if (!hostEl) return;
    var keys = ['beef', 'pork', 'gopchang', 'duck'];
    var sec = CUTS[cur.animal];
    var h = '<div class="cbtabs" role="tablist">' + keys.map(function (k) {
      var s = CUTS[k];
      return '<button class="cbtab' + (k === cur.animal ? ' on' : '') + '" role="tab" aria-selected="' + (k === cur.animal) + '" data-a="' + k + '">' +
        s.tabEmoji + ' ' + esc(s.label) + '</button>';
    }).join('') + '</div>';

    if (sec.fig) {
      const capEn = cur.animal === 'beef' ? 'BEEF CUTS' : 'PORK CUTS';
      const capKr = cur.animal === 'beef' ? '소 17부위 · 한우' : '돼지 13부위 · 삼겹·목살';
      h += '<div class="figbox"><div class="figcap"><b>' + capEn + '</b><span>' + capKr + '</span></div>' + figSVG(cur.animal) + '</div>';
      h += '<p class="fighint">부위를 누르면 아래에 설명이 나옵니다 · 눌린 부위는 색이 진해집니다</p>';
      h += '<div id="cutDetail">' + cardHTML(cur.animal, cur.pick[cur.animal]) + '</div>';
      h += '<div class="cbchips">' + sec.cuts.map(function (c) {
        return '<button class="cchip' + (c.name === cur.pick[cur.animal] ? ' on' : '') + '" data-c="' + esc(c.name) + '">' +
          esc(c.name) + '</button>';
      }).join('') + '</div>';
    } else {
      h += '<div class="cutgrid">' + sec.cuts.map(function (c) { return oldCardHTML(c, sec.color); }).join('') + '</div>';
    }
    h += '<p class="cutnote">가격대는 매장·등급·지역에 따라 크게 달라요. 대략 감각용으로만 봐 주세요.</p>';
    hostEl.innerHTML = h;
  }

  function pick(animal, name) {
    if (!CUTS[animal] || !byName(animal, name)) return;
    cur.pick[animal] = name;
    if (!hostEl) return;
    hostEl.querySelectorAll('.reg').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-c') === name); });
    hostEl.querySelectorAll('.labtxt').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-c') === name); });
    hostEl.querySelectorAll('.cchip').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-c') === name); });
    var d = hostEl.querySelector('#cutDetail');
    if (d) d.innerHTML = cardHTML(animal, name);
  }

  function bind() {
    hostEl.addEventListener('click', function (e) {
      var t = e.target.closest('[data-a],[data-c]');
      if (!t || !hostEl.contains(t)) return;
      var a = t.getAttribute('data-a');
      if (a) { if (a !== cur.animal) { cur.animal = a; render(); } return; }
      var c = t.getAttribute('data-c');
      if (c) pick(cur.animal, c);
    });
  }

  window.CUTS = CUTS;   // 기존 코드(상세 시트의 '부위 설명 보기')가 쓰던 이름

  window.CutBook = {
    render: function (el) {
      if (el && el !== hostEl) { hostEl = el; bind(); }
      render();
    },
    open: function (key) {
      if (!CUTS[key]) return false;
      if (key !== cur.animal) { cur.animal = key; if (hostEl) render(); }
      return true;
    },
    data: CUTS
  };
})();
