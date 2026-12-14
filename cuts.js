/* =======================================================================
   고기없소 — 부위 도감 (그림 + 카드)
   · 소·돼지 그림은 전부 코드로 그린 SVG (이미지 생성 아님, 글자도 SVG <text>)
   · 부위 = 그림 위의 색 영역 + 한글 라벨 + 지시선. 영역/라벨을 누르면 아래 카드가 바뀐다.
   · 좌표계: viewBox 0 0 420 262 — 화면 폭에 맞춰 통째로 확대/축소(반응형)
   ======================================================================= */
(function () {
  'use strict';

  var VW = 420, VH = 262;

  /* ── 동물 그림 ───────────────────────────────────────────────
     sil: 몸통 실루엣(닫힌 패스). 이 패스로 부위 영역을 잘라 내므로
          영역이 몸 밖으로 삐져나가도 그림이 깨지지 않는다. */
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
      base: '#f8e9d8',
      line: '#7d4f33',
      details:
        '<path d="M127,108 C120,103 117,95 121,90 C125,86 131,88 131,94" fill="none" stroke="#7d4f33" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M138,105 C133,99 133,92 138,89 C143,87 147,91 145,96" fill="none" stroke="#7d4f33" stroke-width="3.2" stroke-linecap="round"/>' +
        '<ellipse cx="139" cy="115" rx="9.5" ry="5.6" transform="rotate(28 139 115)" fill="#eccfae" stroke="#7d4f33" stroke-width="1.8"/>' +
        '<ellipse cx="121" cy="143" rx="7" ry="4.4" fill="#ff9a83" opacity=".42"/>' +
        '<circle cx="116" cy="127" r="2.5" fill="#3c2517"/>' +
        '<ellipse cx="104.5" cy="147" rx="2.1" ry="1.5" fill="#7d4f33" opacity=".75"/>' +
        '<path d="M107,158 q5,3 9,1" fill="none" stroke="#7d4f33" stroke-width="1.7" stroke-linecap="round"/>' +
        '<path d="M279,101 C292,104 297,114 293,125" fill="none" stroke="#7d4f33" stroke-width="3.4" stroke-linecap="round"/>' +
        '<circle cx="293" cy="127" r="3.4" fill="#7d4f33"/>'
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
      base: '#fdece6',
      line: '#a2585a',
      details:
        '<path d="M133,110 L128,94 C127,90 131,88 135,91 L145,104 Z" fill="#f3b7b2" stroke="#a2585a" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<ellipse cx="122" cy="152" rx="7" ry="4.4" fill="#ff8f95" opacity=".38"/>' +
        '<circle cx="122" cy="134" r="2.5" fill="#4a2426"/>' +
        '<ellipse cx="103" cy="146" rx="7" ry="6" fill="#f6c3bd" stroke="#a2585a" stroke-width="1.8"/>' +
        '<ellipse cx="101" cy="146" rx="1.5" ry="1.9" fill="#a2585a"/>' +
        '<ellipse cx="106" cy="146" rx="1.5" ry="1.9" fill="#a2585a"/>' +
        '<path d="M108,157 q6,3 10,0" fill="none" stroke="#a2585a" stroke-width="1.7" stroke-linecap="round"/>' +
        '<path d="M303,128 C312,126 314,136 307,138 C302,140 299,135 303,133" fill="none" stroke="#a2585a" stroke-width="3.2" stroke-linecap="round"/>'
    }
  };

  /* ── 부위 데이터 ─────────────────────────────────────────────
     b: 그림 위 영역 {x,y,rx,ry,rot}   a: 지시선이 닿는 점
     l: 라벨 자리 {s:'L'|'T'|'R', x, y} */
  var CUTS = {
    beef: {
      label: '소', tabEmoji: '🐮', title: '소 부위 도감', fig: 'cow', color: '#c0392b',
      cuts: [
        { name: '등심', tag: '소고기의 얼굴',
          line: '한우 하면 제일 먼저 떠오르는 그 자리. 굵은 마블링이 줄줄 흐릅니다.',
          texture: '마블링 상 · 씹을수록 고소한 기름맛',
          tip: '두툼하게 썰어 겉만 진하게, 속은 살짝 핑크로. 뒤집기는 한 번만!',
          when: '첫 소고기 접대, 기념일에 한 점씩', price: '100g 2.3~3.5만원',
          color: '#e2685a', b: { x: 210, y: 108, rx: 25, ry: 13, rot: -2 }, a: [209, 106], l: { s: 'T', x: 226, y: 58 } },
        { name: '안심', tag: '부드러움 끝판왕',
          line: '소 한 마리에 작은 두 덩이뿐. 이가 필요 없는 부위입니다.',
          texture: '마블링 적음 · 결이 곱고 부드러움',
          tip: '너무 익히면 퍽퍽해져요. 30초씩만 굽고 바로 접시로.',
          when: '부모님·아이와 함께, 조용한 식사', price: '100g 2.5~3.8만원',
          color: '#d94f45', b: { x: 249, y: 126, rx: 16, ry: 7, rot: 4 }, a: [250, 127], l: { s: 'R', x: 326, y: 118 } },
        { name: '채끝', tag: '등심과 안심 사이',
          line: '등심의 풍미와 안심의 부드러움을 반씩 섞은 욕심쟁이 부위.',
          texture: '마블링 중상 · 기름지면서 부드러움',
          tip: '두께 1.5cm 정도가 황금비율. 소금만 살짝 뿌려 드세요.',
          when: '술안주보다는 식사, 스테이크파', price: '100g 2.0~3.0만원',
          color: '#ef8a6c', b: { x: 250, y: 108, rx: 17, ry: 12, rot: 4 }, a: [252, 108], l: { s: 'T', x: 264, y: 79 } },
        { name: '갈비살', tag: '감칠맛 폭발',
          line: '뼈에서 바로 떼어 낸 살. 씹을수록 진한 맛이 올라옵니다.',
          texture: '마블링 중 · 결이 거칠지만 쫄깃한 감칠맛',
          tip: '센 불에 겉을 바삭하게. 핏물이 나오면 뒤집을 때예요.',
          when: '갈비집 왔으면 이건 무조건', price: '100g 2.2~3.2만원',
          color: '#c94a3c', b: { x: 214, y: 139, rx: 22, ry: 13, rot: 0 }, a: [214, 140], l: { s: 'T', x: 190, y: 79 } },
        { name: '차돌박이', tag: '얇고 기름진 한 점',
          line: '차돌처럼 흰 기름이 박힌 부위. 얇게 썰어야 진짜입니다.',
          texture: '마블링 최상 · 입에서 녹는 기름',
          tip: '한 장씩 펼쳐 10초씩. 여러 장 겹치면 기름에 잠겨요.',
          when: '된장찌개 넣기 전, 첫 점으로', price: '100g 1.6~2.6만원',
          color: '#f7b9a8', b: { x: 200, y: 175, rx: 14, ry: 6.5, rot: 0 }, a: [200, 175], l: { s: 'L', x: 94, y: 212 } },
        { name: '양지', tag: '국물의 왕',
          line: '구워도 맛있지만 국밥·설렁탕으로 더 유명한 부위.',
          texture: '마블링 적음 · 진한 육향, 쫄깃함',
          tip: '구울 땐 얇게 푹 익혀야 질기지 않아요.',
          when: '해장이 필요할 때', price: '100g 1.2~1.8만원',
          color: '#e07a5f', b: { x: 180, y: 164, rx: 20, ry: 11, rot: -4 }, a: [180, 164], l: { s: 'L', x: 94, y: 188 } },
        { name: '부채살', tag: '결이 예쁜 그 부위',
          line: '부채를 펼친 듯한 결. 비주얼이 먼저 반깁니다.',
          texture: '마블링 중 · 살짝 씹히는 맛',
          tip: '결 반대 방향으로 썰어야 안 질겨요.',
          when: '사진 찍고 싶은 자리', price: '100g 1.4~2.2만원',
          color: '#f19a6e', b: { x: 182, y: 136, rx: 16, ry: 14, rot: -12 }, a: [182, 136], l: { s: 'L', x: 94, y: 140 } },
        { name: '목심', tag: '담백한 실속파',
          line: '소의 목덜미. 기름은 적고 고기 맛은 진합니다.',
          texture: '마블링 적음 · 담백하고 씹는 맛',
          tip: '불을 약하게, 오래 굽지 마세요.',
          when: '고소한 기름기가 부담스러울 때', price: '100g 1.2~1.8만원',
          color: '#cf6a52', b: { x: 150, y: 120, rx: 20, ry: 16, rot: -20 }, a: [150, 120], l: { s: 'L', x: 94, y: 116 } },
        { name: '살치살', tag: '한 마리에 한 점',
          line: '소 한 마리에서 한두 점 나오는 귀한 자리. 대신 귀하니까 비싸요.',
          texture: '마블링 최상 · 부드러움과 기름의 정점',
          tip: '손님이 오셨을 때 한 조각씩. 굽기도 짧게.',
          when: '특별한 날, 딱 한 점', price: '100g 2.5~4.0만원',
          color: '#f2a3a1', b: { x: 176, y: 110, rx: 15, ry: 11, rot: -8 }, a: [176, 110], l: { s: 'T', x: 150, y: 58 } },
        { name: '업진살', tag: '살얼음동동',
          line: '가슴 부위. 기름이 고기보다 많아요.',
          texture: '마블링 최상 · 기름진 감칠맛',
          tip: '두꺼우면 겉만 익혀도 충분. 마늘과 함께.',
          when: '기름진 고기를 진짜 원할 때', price: '100g 1.6~2.4만원',
          color: '#e8917a', b: { x: 220, y: 162, rx: 19, ry: 11, rot: 0 }, a: [220, 162], l: { s: 'R', x: 326, y: 212 } },
        { name: '치마살', tag: '숨은 보석',
          line: '옆구리 살. 아는 사람만 시키는 부위입니다.',
          texture: '마블링 중 · 진하고 쫄깃한 식감',
          tip: '두툼하게, 겉은 바싹 속은 촉촉하게.',
          when: '고기 고수와 함께', price: '100g 1.4~2.0만원',
          color: '#b74a3f', b: { x: 256, y: 158, rx: 17, ry: 11, rot: 6 }, a: [256, 158], l: { s: 'R', x: 326, y: 188 } },
        { name: '토시살', tag: '혈육의 맛',
          line: '안창살 옆, 붉은 기운이 도는 부위. 진한 맛이 특징.',
          texture: '마블링 적음 · 철분 향과 쫄깃함',
          tip: '센 불에 짧게. 익히면 수축하니 넉넉히 올리세요.',
          when: '진한 맛을 좋아하는 사람과', price: '100g 1.5~2.2만원',
          color: '#d76a5a', b: { x: 278, y: 156, rx: 10, ry: 11, rot: 8 }, a: [278, 156], l: { s: 'R', x: 326, y: 164 } },
        { name: '사태', tag: '국거리·수육 담당',
          line: '소의 다리 살. 힘줄이 많아 오래 끓일수록 국물이 진해집니다.',
          texture: '마블링 거의 없음 · 힘줄의 쫄깃함',
          tip: '구이보다 국·수육. 굽는다면 얇게, 오래.',
          when: '국이나 수육을 직접 할 때', price: '100g 1.0~1.6만원',
          color: '#c97d63', b: { x: 156, y: 196, rx: 9, ry: 16, rot: 0 }, a: [156, 196], l: { s: 'L', x: 94, y: 236 } },
        { name: '설도', tag: '볼기살',
          line: '뒷다리 안쪽, 볼기살이라 부르는 자리. 살코기가 실하고 결이 곱습니다.',
          texture: '마블링 적음 · 담백한 살코기',
          tip: '불고기·장조림용. 구우면 살짝 질겨요.',
          when: '불고기감을 찾을 때', price: '100g 1.1~1.7만원',
          color: '#d98a6f', b: { x: 282, y: 138, rx: 13, ry: 13, rot: 10 }, a: [282, 138], l: { s: 'R', x: 326, y: 140 } },
        { name: '우둔', tag: '엉덩이살',
          line: '뒷다리 위쪽. 기름이 적고 살이 단단합니다.',
          texture: '마블링 적음 · 단단하고 진한 맛',
          tip: '얇게 썰어 살짝만. 두꺼우면 퍽퍽해요.',
          when: '가성비로 소고기 먹을 때', price: '100g 1.1~1.8만원',
          color: '#bf5f4c', b: { x: 276, y: 116, rx: 17, ry: 15, rot: 12 }, a: [276, 116], l: { s: 'T', x: 298, y: 58 } },
        { name: '홍두깨', tag: '뒷다리 바깥',
          line: '둥근 살덩이 모양에서 이름이 왔습니다. 육회·장조림에도 갑니다.',
          texture: '마블링 적음 · 쫄깃하고 담백',
          tip: '결 반대로 얇게 썰어 짧게.',
          when: '육회·장조림, 가성비', price: '100g 1.0~1.6만원',
          color: '#a95141', b: { x: 286, y: 166, rx: 11, ry: 12, rot: 8 }, a: [286, 166], l: { s: 'R', x: 326, y: 236 } },
        { name: '꾸리', tag: '어깨 앞쪽 동글살',
          line: '앞다리 위쪽의 동글동글한 살. 국거리로 많이 나갑니다.',
          texture: '마블링 적음 · 결이 굵고 쫄깃',
          tip: '오래 끓이면 부드러워져요. 구이는 얇게.',
          when: '국·찌개, 실속 구이', price: '100g 1.0~1.6만원',
          color: '#e3a07c', b: { x: 156, y: 150, rx: 14, ry: 13, rot: -10 }, a: [156, 150], l: { s: 'L', x: 94, y: 164 } }
      ],
      order: ['목심', '부채살', '꾸리', '양지', '갈비살', '등심', '채끝', '우둔', '안심', '치마살', '토시살', '설도', '홍두깨', '업진살', '차돌박이', '사태', '살치살']
    },
    pork: {
      label: '돼지', tabEmoji: '🐷', title: '돼지 부위 도감', fig: 'pig', color: '#d98880',
      cuts: [
        { name: '삼겹살', tag: '국민 고기',
          line: '살과 기름이 세 겹. 설명이 필요 없는 그 부위.',
          texture: '기름 중상 · 고소하고 쫄깃',
          tip: '두툼하게 올리고, 기름이 흐를 때 김치 한 장 올려 드세요.',
          when: '회식, 생일, 그냥 오늘', price: '1인분 1.5~2.0만원',
          color: '#f3a39a', b: { x: 218, y: 164, rx: 24, ry: 12, rot: 0 }, a: [218, 164], l: { s: 'R', x: 326, y: 140 } },
        { name: '목살', tag: '고기 맛 자체',
          line: '지방보다 살집 위주. 고기 본연의 맛이 진합니다.',
          texture: '기름 중 · 탄력 있고 실한 식감',
          tip: '불을 약하게 오래. 뒤집으며 천천히 익히면 촉촉해요.',
          when: '기름진 게 부담스러운 자리', price: '1인분 1.4~1.9만원',
          color: '#e2807a', b: { x: 152, y: 116, rx: 19, ry: 14, rot: -15 }, a: [152, 116], l: { s: 'L', x: 94, y: 116 } },
        { name: '항정살', tag: '돼지고기의 마블링',
          line: '목덜미살. 돼지고기에서 드물게 마블링이 잡히는 부위.',
          texture: '마블링 상 · 아삭하고 부드러운 반전',
          tip: '두께 있게 썰어야 식감이 살아요. 너무 익히지 마세요.',
          when: '돼지고기로 특별함을 보여주고 싶을 때', price: '1인분 1.8~2.5만원',
          color: '#f7c0b2', b: { x: 138, y: 148, rx: 13, ry: 11, rot: -20 }, a: [138, 148], l: { s: 'L', x: 94, y: 164 } },
        { name: '가브리살', tag: '항정살의 친구',
          line: '항정살 옆의 부드러운 살. 물량이 적어 귀합니다.',
          texture: '마블링 중상 · 부드럽고 고소',
          tip: '센 불에 겉만 빠르게. 촉촉한 속을 남기세요.',
          when: '고기집에서 눈 맞으면 바로 시키기', price: '1인분 1.8~2.4만원',
          color: '#eda39a', b: { x: 158, y: 154, rx: 12, ry: 10, rot: -10 }, a: [158, 154], l: { s: 'L', x: 94, y: 140 } },
        { name: '갈매기살', tag: '부드러움의 자존심',
          line: '돼지 안심 아래. 돼지고기 중 가장 부드러운 축.',
          texture: '마블링 적음 · 결이 곱고 부드러움',
          tip: '얇게 썰어 짧게 구우면 살얼음처럼 녹아요.',
          when: '아이와 함께, 부드러운 걸 원할 때', price: '1인분 1.6~2.2만원',
          color: '#d9706a', b: { x: 176, y: 146, rx: 13, ry: 9, rot: -6 }, a: [176, 146], l: { s: 'L', x: 94, y: 188 } },
        { name: '등갈비', tag: '손이 가는 재미',
          line: '뼈를 따라 붙은 살. 뼈에서 떼어 먹는 맛이 있습니다.',
          texture: '마블링 중 · 결이 굵고 쫄깃',
          tip: '불판 한쪽에 두고 천천히, 겉을 바싹하게.',
          when: '천천히 오래 먹는 자리', price: '1인분 1.6~2.2만원',
          color: '#c9635c', b: { x: 198, y: 136, rx: 20, ry: 12, rot: 0 }, a: [198, 136], l: { s: 'T', x: 196, y: 79 } },
        { name: '오겹살', tag: '삼겹살의 형님',
          line: '겹이 하나 더. 껍질까지 붙어 있어 씹는 맛이 다릅니다.',
          texture: '기름 상 · 껍질의 쫄깃함',
          tip: '껍질 쪽부터 익혀야 바삭해요.',
          when: '삼겹살이 살짝 심심할 때', price: '1인분 1.6~2.1만원',
          color: '#f5b3a4', b: { x: 170, y: 168, rx: 16, ry: 11, rot: -8 }, a: [170, 168], l: { s: 'L', x: 94, y: 212 } },
        { name: '뒷고기', tag: '곱창집의 인기 메뉴',
          line: '지방과 살이 섞인 자투리 부위. 된장·고추장 양념과 찰떡.',
          texture: '기름 중상 · 양념이 배면 최고',
          tip: '양념 뒷고기는 불판을 살짝 낮추고 눌러 굽기.',
          when: '곱창집에서 마지막 한 판', price: '1인분 1.0~1.5만원',
          color: '#dd8b7f', b: { x: 256, y: 164, rx: 18, ry: 12, rot: 4 }, a: [256, 164], l: { s: 'R', x: 326, y: 168 } },
        { name: '앞다리', tag: '불고기·찌개 단골',
          line: '어깨살. 기름이 적당히 섞여 양념이 잘 배는 부위입니다.',
          texture: '기름 중 · 씹는 맛과 부드러움 사이',
          tip: '양념 불고기·김치찌개에 최고. 구이엔 조금 질겨요.',
          when: '집에서 불고기 해 먹을 때', price: '1인분 1.0~1.5만원',
          color: '#cf7a70', b: { x: 152, y: 196, rx: 11, ry: 15, rot: 0 }, a: [152, 196], l: { s: 'L', x: 94, y: 236 } },
        { name: '뒷다리', tag: '볼살·설깃이 여기',
          line: '뒷다리 통째. 부드러운 볼살, 담백한 설깃이 함께 붙어 있습니다.',
          texture: '기름 적음 · 살코기 위주, 담백',
          tip: '수육·보쌈·스테이크용. 구울 땐 얇게.',
          when: '수육·보쌈, 담백한 구이', price: '1인분 1.0~1.5만원',
          color: '#b8615a', b: { x: 272, y: 178, rx: 20, ry: 18, rot: 5 }, a: [272, 178], l: { s: 'R', x: 326, y: 196 } },
        { name: '등심', tag: '담백한 등살',
          line: '등 위쪽 살. 기름이 적어 담백하고 결이 고릅니다.',
          texture: '기름 적음 · 담백하고 부드러움',
          tip: '얇게 썰어 짧게. 오래 구우면 퍽퍽해져요.',
          when: '담백한 구이, 아이와 함께', price: '1인분 1.3~1.8만원',
          color: '#e88f86', b: { x: 206, y: 108, rx: 26, ry: 12, rot: -2 }, a: [206, 108], l: { s: 'T', x: 226, y: 58 } },
        { name: '안심', tag: '가장 부드러운 살',
          line: '등심 안쪽의 가느다란 살. 돼지고기에서 제일 부드럽습니다.',
          texture: '기름 거의 없음 · 결이 곱고 연함',
          tip: '센 불에 겉만. 속은 촉촉하게 남기세요.',
          when: '부드러운 걸 원할 때', price: '1인분 1.4~1.9만원',
          color: '#f0a89f', b: { x: 232, y: 124, rx: 17, ry: 8, rot: 0 }, a: [232, 124], l: { s: 'T', x: 268, y: 58 } },
        { name: '잡육', tag: '자투리 실속',
          line: '여러 부위 자투리를 모은 살. 양념 구이로 나오는 경우가 많습니다.',
          texture: '부위마다 다름 · 기름 섞임',
          tip: '된장·고추장 양념에 볶듯이. 값이 착해요.',
          when: '가볍게 한 끼, 볶음밥까지', price: '1인분 0.9~1.3만원',
          color: '#c97b6e', b: { x: 238, y: 182, rx: 14, ry: 10, rot: 4 }, a: [238, 182], l: { s: 'R', x: 326, y: 224 } }
      ],
      order: ['목살', '항정살', '가브리살', '갈매기살', '오겹살', '등갈비', '등심', '안심', '삼겹살', '뒷고기', '잡육', '뒷다리', '앞다리']
    },
    gopchang: {
      label: '곱창·막창', tabEmoji: '🍢', title: '곱창·막창 도감', color: '#b9770e',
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
      label: '오리', tabEmoji: '🦆', title: '오리 도감', color: '#7d6608',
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
    var legs = (fig.farLegs || []).map(function (d) {
      return '<path d="' + d + '" fill="' + fig.base + '" stroke="' + fig.line + '" stroke-width="2" stroke-linejoin="round" opacity=".9"/>';
    }).join('');

    var blobs = sec.order.map(function (nm) {
      var c = byName(animal, nm); if (!c || !c.b) return '';
      var on = (nm === pick) ? ' on' : '';
      return '<ellipse class="reg' + on + '" data-c="' + esc(nm) + '" cx="' + c.b.x + '" cy="' + c.b.y +
        '" rx="' + c.b.rx + '" ry="' + c.b.ry + '" transform="rotate(' + (c.b.rot || 0) + ' ' + c.b.x + ' ' + c.b.y + ')"' +
        ' fill="' + c.color + '" stroke="#fffaf3" stroke-width="1.8"/>';
    }).join('');

    var halo = '', line = '', labels = '', dots = '';
    sec.cuts.forEach(function (c) {
      if (!c.a || !c.l) return;
      var ax = c.a[0], ay = c.a[1], l = c.l, d;
      if (l.s === 'L') d = 'M' + (l.x + 1) + ',' + (l.y - 4) + ' L' + (l.x + 19) + ',' + (l.y - 4) + ' ' + ax + ',' + ay;
      else if (l.s === 'R') d = 'M' + (l.x - 3) + ',' + (l.y - 4) + ' L' + (l.x - 21) + ',' + (l.y - 4) + ' ' + ax + ',' + ay;
      else d = 'M' + l.x + ',' + (l.y + 6) + ' L' + l.x + ',' + (l.y + 16) + ' ' + ax + ',' + ay;
      halo += '<path class="lead" d="' + d + '"/>';
      line += '<path class="lead2" d="' + d + '"/>';
      var anchor = l.s === 'L' ? 'end' : (l.s === 'T' ? 'middle' : 'start');
      labels += '<text class="labtxt' + (c.name === pick ? ' on' : '') + '" data-c="' + esc(c.name) + '" x="' + l.x + '" y="' + l.y +
        '" text-anchor="' + anchor + '">' + esc(c.name) + '</text>';
      dots += '<circle class="adot" cx="' + ax + '" cy="' + ay + '" r="2.3" fill="#fffaf3" stroke="' + fig.line + '" stroke-width="1.1"/>';
    });

    return '<svg class="cutfig-svg" viewBox="0 0 ' + VW + ' ' + VH + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(sec.title) + ' 그림">' +
      '<defs><clipPath id="' + cid + '"><path d="' + fig.sil + '"/></clipPath></defs>' +
      '<ellipse cx="205" cy="229" rx="130" ry="8" fill="#2a1a10" opacity=".06"/>' +
      legs +
      '<g clip-path="url(#' + cid + ')">' +
        '<path d="' + fig.sil + '" fill="' + fig.base + '"/>' +
        blobs +
      '</g>' +
      '<path d="' + fig.sil + '" fill="none" stroke="' + fig.line + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      fig.details +
      '<g class="leads">' + halo + line + '</g>' +
      '<g class="labs">' + labels + '</g>' +
      '<g class="dots">' + dots + '</g>' +
      '</svg>';
  }

  /* ── 카드 ── */
  function cardHTML(animal, name) {
    var c = byName(animal, name);
    if (!c) return '';
    return '<article class="cdcard" style="--cc:' + c.color + '">' +
      '<div class="cdh"><span class="cdsw"></span><b>' + esc(c.name) + '</b><span class="cdtag">' + esc(c.tag) + '</span></div>' +
      '<p class="cdline">' + esc(c.line) + '</p>' +
      '<div class="kv">' +
        '<div><span class="k">맛·식감</span><span class="v">' + esc(c.texture) + '</span></div>' +
        '<div><span class="k">굽기 팁</span><span class="v">' + esc(c.tip) + '</span></div>' +
        '<div><span class="k">어울림</span><span class="v">' + esc(c.when) + '</span></div>' +
        '<div><span class="k">가격대</span><span class="v">' + esc(c.price || '-') + '</span></div>' +
      '</div></article>';
  }

  function oldCardHTML(c, color) {
    return '<article class="cutcard" style="--cc:' + (color || '#b9770e') + '">' +
      '<div class="top"><span class="dot" style="background:' + (color || '#b9770e') + '"></span><span class="cn">' + esc(c.name) + '</span><span class="ct">' + esc(c.tag) + '</span></div>' +
      '<p class="line">' + esc(c.line) + '</p>' +
      '<div class="kv">' +
        '<div><span class="k">맛·식감</span><span class="v">' + esc(c.texture) + '</span></div>' +
        '<div><span class="k">굽기 팁</span><span class="v">' + esc(c.tip) + '</span></div>' +
        '<div><span class="k">어울림</span><span class="v">' + esc(c.when) + '</span></div>' +
        '<div><span class="k">가격대</span><span class="v">' + esc(c.price || '-') + '</span></div>' +
      '</div></article>';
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
      h += '<div class="figbox">' + figSVG(cur.animal) + '</div>';
      h += '<p class="fighint">부위를 눌러 보세요 · 눌린 부위는 색이 진해집니다</p>';
      h += '<div id="cutDetail">' + cardHTML(cur.animal, cur.pick[cur.animal]) + '</div>';
      h += '<div class="cbchips">' + sec.cuts.map(function (c) {
        return '<button class="cchip' + (c.name === cur.pick[cur.animal] ? ' on' : '') + '" data-c="' + esc(c.name) + '">' +
          '<span class="sw" style="background:' + c.color + '"></span>' + esc(c.name) + '</button>';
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
    if (cur.animal !== animal) { cur.animal = animal; render(); return; }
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
