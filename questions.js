// 1-сынып Әліппе: «Вв дыбысы және әрпі» — Негізгі 10 және қосымша 10 тапсырма қоры
window.DEFAULT_QUESTIONS = [
  // ================= НЕГІЗГІ 10 ТАПСЫРМА =================
  {
    id: 1,
    pool: 'main',
    badge: '1-ТАПСЫРМА — ДЫБЫСТЫ ТАНЫ',
    type: 'choice',
    question: 'В қандай дыбыс?',
    options: [
      'Дауысты дыбыс',
      'Ұяң дауыссыз дыбыс',
      'Қатаң дауыссыз дыбыс'
    ],
    correctIndex: 1,
    correctFeedback: 'Жарайсың! В – ұяң дауыссыз дыбыс.'
  },
  {
    id: 2,
    pool: 'main',
    badge: '2-ТАПСЫРМА — ДҰРЫС ТҮСТІ ТАҢДА',
    type: 'color',
    question: 'В дыбысын қандай түспен белгілейміз?',
    options: [
      { label: 'Қызыл', color: '#E84A5F', ring: '#B52B3E' },
      { label: 'Көк', color: '#3284D6', ring: '#1E5FA3' },
      { label: 'Жасыл', color: '#58B368', ring: '#388547' }
    ],
    correctIndex: 1,
    correctFeedback: 'Тамаша! Дауыссыз дыбысты көк түспен белгілейміз.'
  },
  {
    id: 3,
    pool: 'main',
    badge: '3-ТАПСЫРМА — СУРЕТТІ ТАҢДА',
    type: 'image_choice',
    question: 'Қай сөз В дыбысынан басталады?',
    hideLabelsInitially: true,
    options: [
      { label: 'Алма', img: 'assets/apple.png' },
      { label: 'Вагон', img: 'assets/wagon.png', highlightV: true },
      { label: 'Кітап', img: 'assets/book.png' }
    ],
    correctIndex: 1,
    correctFeedback: 'Керемет! «Вагон» сөзі В дыбысынан басталады.'
  },
  {
    id: 4,
    pool: 'main',
    badge: '4-ТАПСЫРМА — БУЫНДАРДЫ САНА',
    type: 'syllable_count',
    question: '«Велосипед» сөзінде неше буын бар?',
    image: 'assets/bicycle.png',
    displayWord: 'Велосипед',
    syllableReveal: 'ве-ло-си-пед',
    options: ['2 буын', '3 буын', '4 буын'],
    correctIndex: 2,
    correctFeedback: 'Өте жақсы! Ве-ло-си-пед — 4 буын.'
  },
  {
    id: 5,
    pool: 'main',
    badge: '5-ТАПСЫРМА — АРТЫҒЫН ТАП',
    type: 'odd_one_out',
    question: 'В әрпі кездеспейтін сөзді тап.',
    shuffleOptions: true,
    options: [
      { label: 'Вагон', img: 'assets/wagon.png', hasV: true },
      { label: 'Вокзал', img: 'assets/station.png', hasV: true },
      { label: 'Бақбақ', img: 'assets/dandelion.png', hasV: false },
      { label: 'Автобус', img: 'assets/bus.png', hasV: true }
    ],
    correctLabel: 'Бақбақ',
    correctFeedback: 'Сен тапқырсың! «Бақбақ» сөзінде В әрпі жоқ.'
  },
  {
    id: 6,
    pool: 'main',
    badge: '6-ТАПСЫРМА — ЖОҒАЛҒАН ӘРІП',
    type: 'missing_letter',
    question: 'Түсіп қалған әріпті тап.',
    image: 'assets/station.png',
    wordBefore: '',
    wordAfter: 'окзал',
    fullWord: 'Вокзал',
    options: ['Б', 'В', 'П'],
    correctIndex: 1,
    correctFeedback: 'Дұрыс жауап! Толық сөз — Вокзал.'
  },
  {
    id: 7,
    pool: 'main',
    badge: '7-ТАПСЫРМА — БУЫНДАРДАН СӨЗ ҚҰРА',
    type: 'syllable_order',
    question: 'Буындарды дұрыс ретпен орналастыр.',
    image: 'assets/bicycle.png',
    scrambled: ['ло', 'пед', 'ве', 'си'],
    correctOrder: ['ве', 'ло', 'си', 'пед'],
    fullWord: 'Велосипед',
    correctFeedback: 'Тамаша! Ве-ло-си-пед — Велосипед!'
  },
  {
    id: 8,
    pool: 'main',
    badge: '8-ТАПСЫРМА — ӘРІПТІҢ ОРНЫН ТАП',
    type: 'letter_position',
    question: 'В әрпі сөздің ортасында кездесетін сөзді тап.',
    options: [
      { label: 'Вагон', img: 'assets/wagon.png' },
      { label: 'Аквариум', img: 'assets/aquarium.png', highlightV: true },
      { label: 'Вокзал', img: 'assets/station.png' }
    ],
    correctIndex: 1,
    correctFeedback: 'Жарайсың! «Аквариум» сөзінде В әрпі ортасында тұр.'
  },
  {
    id: 9,
    pool: 'main',
    badge: '9-ТАПСЫРМА — ДҰРЫС АЙТ',
    type: 'suffix_speak',
    question: '«Велосипед» сөзіне дұрыс қосымшаны жалға.',
    image: 'assets/bicycle.png',
    repeatImageCount: 3,
    baseWord: 'велосипед',
    mergedWord: 'Велосипедтер',
    speakPrompt: 'Сөзді дауыстап оқы!',
    options: ['-тар', '-тер', '-дар'],
    correctIndex: 1,
    correctFeedback: 'Керемет! Велосипед + тер = Велосипедтер!'
  },
  {
    id: 10,
    pool: 'main',
    badge: '10-ТАПСЫРМА — СУРЕТ БОЙЫНША ӘҢГІМЕЛЕ',
    type: 'story_open',
    question: 'Сурет бойынша шағын әңгіме құра.',
    image: 'assets/story_scene.png',
    guidingQuestions: [
      'Балалар қайда жүр?',
      'Олар не істеп жүр?',
      'Велосипед тебудің қандай пайдасы бар?'
    ],
    helperWords: 'Балалар, саябақ, велосипед, денсаулық.',
    correctFeedback: 'Мәреге жақындадық! Өте әдемі әңгіме болды!'
  },

  // ================= ҚОСЫМША 10 ТАПСЫРМА (11–20) =================
  {
    id: 11,
    pool: 'extra',
    badge: '11-ТАПСЫРМА — ҚОСЫМША СҰРАҚ',
    type: 'choice',
    question: 'Қай әріп бүгінгі сабақта таныстырылды?',
    options: ['Бб', 'Вв', 'Фф'],
    correctIndex: 1,
    correctFeedback: 'Дұрыс! Бүгінгі сабақтың әрпі — Вв.'
  },
  {
    id: 12,
    pool: 'extra',
    badge: '12-ТАПСЫРМА — ӘРІПТЕРДІ САНА',
    type: 'choice',
    question: '«Вагон» сөзінде неше әріп бар?',
    image: 'assets/wagon.png',
    options: ['4', '5', '6'],
    correctIndex: 1,
    correctFeedback: 'Жарайсың! В-а-г-о-н — 5 әріп.'
  },
  {
    id: 13,
    pool: 'extra',
    badge: '13-ТАПСЫРМА — БУЫНДАРДЫ САНА',
    type: 'choice',
    question: '«Вагон» сөзінде неше буын бар?',
    image: 'assets/wagon.png',
    options: ['1', '2', '3'],
    correctIndex: 1,
    correctFeedback: 'Тамаша! Ва-гон — 2 буын.'
  },
  {
    id: 14,
    pool: 'extra',
    badge: '14-ТАПСЫРМА — СӨЗДІ ТАП',
    type: 'choice',
    question: 'Қай сөзде В әрпі бар?',
    image: 'assets/bus.png',
    options: ['Алма', 'Автобус', 'Қар'],
    correctIndex: 1,
    correctFeedback: 'Керемет! «Автобус» сөзінде В әрпі бар.'
  },
  {
    id: 15,
    pool: 'extra',
    badge: '15-ТАПСЫРМА — ЖОҒАЛҒАН ӘРІП',
    type: 'missing_letter',
    question: 'Түсіп қалған әріпті тап.',
    image: 'assets/aquarium.png',
    wordBefore: 'ак',
    wordAfter: 'ариум',
    fullWord: 'Аквариум',
    options: ['Б', 'Ф', 'В'],
    correctIndex: 2,
    correctFeedback: 'Өте жақсы! Толық сөз — Аквариум.'
  },
  {
    id: 16,
    pool: 'extra',
    badge: '16-ТАПСЫРМА — ДҰРЫС ЖАЗЫЛУЫ',
    type: 'choice',
    question: 'Қай сөз дұрыс жазылған?',
    image: 'assets/bicycle.png',
    options: ['Белосипед', 'Велосипед', 'Велосепед'],
    correctIndex: 1,
    correctFeedback: 'Дұрыс жауап! Велосипед.'
  },
  {
    id: 17,
    pool: 'extra',
    badge: '17-ТАПСЫРМА — БІРІНШІ БУЫН',
    type: 'choice',
    question: '«Велосипед» сөзінің бірінші буынын тап.',
    image: 'assets/bicycle.png',
    options: ['ве', 'ло', 'си'],
    correctIndex: 0,
    correctFeedback: 'Жарайсың! Бірінші буын — ве.'
  },
  {
    id: 18,
    pool: 'extra',
    badge: '18-ТАПСЫРМА — МАҒЫНАСЫН ТАП',
    type: 'choice',
    question: 'Велосипед дегеніміз не?',
    image: 'assets/bicycle.png',
    options: ['Өсімдік түрі', 'Көлік түрі', 'Жануар түрі'],
    correctIndex: 1,
    correctFeedback: 'Тамаша! Велосипед — көлік түрі.'
  },
  {
    id: 19,
    pool: 'extra',
    badge: '19-ТАПСЫРМА — ҚОСЫМША ЖАЛҒА',
    type: 'suffix_speak',
    question: '«Автобус» сөзіне дұрыс қосымшаны жалға.',
    image: 'assets/bus.png',
    repeatImageCount: 2,
    baseWord: 'автобус',
    mergedWord: 'Автобустар',
    speakPrompt: 'Толық сөзді дауыстап оқы!',
    options: ['-тер', '-тар', '-дар'],
    correctIndex: 1,
    correctFeedback: 'Керемет! Автобус + тар = Автобустар.'
  },
  {
    id: 20,
    pool: 'extra',
    badge: '20-ТАПСЫРМА — ТҮСІНІП ОҚЫ',
    type: 'choice',
    question: 'Қай сөйлем дұрыс?',
    image: 'assets/tram.png',
    options: [
      'Велосипед суда жүзеді.',
      'Велосипед аспанда ұшады.',
      'Велосипедпен жолда жүреміз.'
    ],
    correctIndex: 2,
    correctFeedback: 'Өте жақсы! Велосипедпен жолда жүреміз.'
  }
];

window.PRAISE_WORDS = [
  'Жарайсың!',
  'Керемет!',
  'Тамаша!',
  'Өте жақсы!',
  'Сен тапқырсың!',
  'Алға!',
  'Дұрыс жауап!',
  'Мәреге жақындадық!'
];

window.ENCOURAGE_WORDS = [
  'Тағы бір рет ойланып көр!',
  'Сенің қолыңнан келеді!',
  'Асықпай, қайта таңда!',
  'Бірге ойланып көрейік!'
];
