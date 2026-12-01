// Every project lives here. Lists, the case sheet and the hero are built from this file.
// side: 'a' — commercial work for clients; 'b' — independent work and experiments.
// tags drive the filter on the A-side: music, motion, design.
// To add a beat, a release or a new case, add one entry; nothing else needs editing.

const v5 = name => `./media/v5/${name}`;
const frames = (id, count) => Array.from({ length: count }, (_, i) => `./media/v6/frames/${id}-${String(i + 1).padStart(2, '0')}.webp`);

export const works = [
  {
    id: 'avito',
    side: 'a',
    title: { en: 'Avito / Special Equipment', ru: 'Avito / Спецтехника' },
    client: 'Avito',
    tags: ['music'],
    role: { en: 'Music', ru: 'Музыка' },
    kind: { en: 'Music for advertising', ru: 'Музыка для рекламы' },
    format: '16:9 · 0:20',
    text: {
      en: 'I wrote the music for a twenty-second spot built around machinery, animated product cards and the closing line.',
      ru: 'Я написал музыку для двадцатисекундного ролика с крупными планами техники, анимированными карточками и финальной репликой.'
    },
    thumb: v5('avito-320.webp'),
    poster: [v5('avito-720.webp'), v5('avito-1440.webp')],
    media: { type: 'video', src: v5('avito.mp4'), compact: v5('avito-960.mp4'), sound: true, wave: './media/v6/avito-wave.json' },
    frames: frames('avito', 6)
  },
  {
    id: 'uralsib',
    side: 'a',
    title: { en: 'Uralsib / Father Frost', ru: 'Уралсиб / Дед Мороз' },
    client: 'Uralsib',
    tags: ['music'],
    role: { en: 'Music', ru: 'Музыка' },
    kind: { en: 'Music for advertising', ru: 'Музыка для рекламы' },
    format: '16:9 · 0:30',
    text: {
      en: 'Music for a holiday spot that moves between an on-stage performance and a story told through short cuts.',
      ru: 'Музыка для новогоднего ролика, где выступление на сцене чередуется с короткими сценами истории.'
    },
    thumb: v5('uralsib-320.webp'),
    poster: [v5('uralsib-720.webp'), v5('uralsib-1280.webp')],
    media: { type: 'video', src: v5('uralsib.mp4'), compact: v5('uralsib-960.mp4'), sound: true, wave: './media/v6/uralsib-wave.json' },
    frames: frames('uralsib', 8)
  },
  {
    id: 'insight',
    side: 'a',
    title: { en: 'Insight Music', ru: 'Insight Music' },
    client: 'Insight Music',
    tags: ['music', 'motion'],
    role: { en: 'Sound & motion', ru: 'Звук и анимация' },
    kind: { en: 'Sound / Motion', ru: 'Звук / Моушн' },
    format: '16:9 · 0:05',
    text: {
      en: 'Sound and a five-second motion piece. The wordmark folds, stretches and returns to its final shape.',
      ru: 'Звук и пятисекундная анимация. Название складывается, растягивается и возвращается к финальной форме.'
    },
    thumb: v5('insight-320.webp'),
    poster: [v5('insight-720.webp'), v5('insight-1280.webp')],
    media: { type: 'video', src: v5('insight.mp4'), sound: true, wave: './media/v6/insight-wave.json' },
    frames: frames('insight', 4)
  },
  {
    id: 'colour-of-mind',
    side: 'a',
    title: { en: 'Colour of Mind', ru: 'Colour of Mind' },
    client: 'Colour of Mind',
    tags: ['motion'],
    role: { en: 'Motion graphics', ru: 'Моушн-графика' },
    kind: { en: 'Motion graphics', ru: 'Моушн-графика' },
    format: '16:9 · 5 × 0:03',
    text: {
      en: 'Tracking marks, grids and fragments of light move across five live-action shots.',
      ru: 'Метки трекинга, сетки и вспышки света проходят через пять кадров.'
    },
    thumb: v5('colour-1-320.webp'),
    poster: [v5('colour-1-720.webp'), v5('colour-1-1440.webp')],
    media: {
      type: 'clips', label: { en: 'Shot', ru: 'Кадр' },
      clips: [1, 2, 3, 4, 5].map(n => ({ src: v5(`colour-${n}.mp4`), poster: [v5(`colour-${n}-720.webp`), v5(`colour-${n}-1440.webp`)] }))
    }
  },
  {
    id: 'definity',
    side: 'a',
    title: { en: 'Definity', ru: 'Definity' },
    client: 'Definity',
    tags: ['motion'],
    role: { en: 'Product motion', ru: 'Продуктовый моушн' },
    kind: { en: 'Product motion', ru: 'Продуктовый моушн' },
    format: '16:9 · 0:30',
    text: {
      en: 'A product insert with a rotating phone, green terrain and animated interface details.',
      ru: 'Продуктовая вставка с вращающимся телефоном, зелёным ландшафтом и движением интерфейса.'
    },
    thumb: v5('definity-320.webp'),
    poster: [v5('definity-720.webp'), v5('definity-1440.webp')],
    media: { type: 'video', src: v5('definity.mp4'), compact: v5('definity-960.mp4'), sound: true, wave: './media/v6/definity-wave.json' },
    frames: frames('definity', 8)
  },
  {
    id: 'attention',
    side: 'a',
    title: { en: 'The Price of Attention', ru: 'Цена внимания' },
    client: 'The Price of Attention',
    tags: ['motion'],
    role: { en: 'Title sequence', ru: 'Открывающие титры' },
    kind: { en: 'Title sequence', ru: 'Титры' },
    format: '16:9 · 0:16',
    text: {
      en: 'A small figure under a beam of color, with rings of light gathering around it before the title appears.',
      ru: 'Маленькая фигура под цветным лучом. Световые кольца собираются вокруг неё перед появлением титра.'
    },
    thumb: v5('attention-320.webp'),
    poster: [v5('attention-720.webp'), v5('attention-1280.webp')],
    media: { type: 'video', src: v5('attention.mp4'), compact: v5('attention-960.mp4'), sound: true, wave: './media/v6/attention-wave.json' },
    frames: frames('attention', 6)
  },
  {
    id: 'dinamo',
    side: 'a',
    title: { en: 'Dinamo', ru: 'Динамо' },
    client: 'Dinamo',
    tags: ['motion'],
    role: { en: 'Motion graphics', ru: 'Моушн-графика' },
    kind: { en: 'Motion graphics', ru: 'Моушн-графика' },
    format: '5 × 0:02–0:05',
    text: {
      en: 'Five short graphics that turn a goal, a photograph and the energy of a crowd into motion.',
      ru: 'Пять коротких фрагментов, в которых гол, фотография и энергия трибун превращаются в движение.'
    },
    thumb: v5('dinamo-1-320.webp'),
    poster: [v5('dinamo-1-720.webp'), v5('dinamo-1-1280.webp')],
    media: {
      type: 'clips', label: { en: 'Clip', ru: 'Клип' },
      clips: [1, 2, 3, 4, 5].map(n => ({ src: v5(`dinamo-${n}.mp4`), poster: [v5(`dinamo-${n}-720.webp`), v5(`dinamo-${n}-1280.webp`)] }))
    }
  },
  {
    id: 'uzel',
    side: 'a',
    title: { en: 'Uzel Invest', ru: 'Uzel Invest' },
    client: 'Uzel Invest',
    tags: ['motion'],
    role: { en: 'Interface motion', ru: 'Анимация интерфейса' },
    kind: { en: 'Interface motion', ru: 'Анимация интерфейса' },
    format: '9:16 · 0:09',
    text: {
      en: 'Motion for a vertical investment interface. Charts, cards and indicators appear in sequence.',
      ru: 'Анимация вертикального инвестиционного интерфейса. Графики, карточки и показатели появляются по очереди.'
    },
    thumb: v5('uzel-320.webp'),
    poster: [v5('uzel-720.webp'), v5('uzel-800.webp')],
    media: { type: 'video', src: v5('uzel.mp4'), loop: true, vertical: true },
    frames: frames('uzel', 5)
  },
  {
    id: 'sluzhenie',
    side: 'a',
    title: { en: 'Sluzhenie', ru: 'Служение' },
    client: 'Sluzhenie',
    tags: ['motion', 'design'],
    role: { en: 'Title', ru: 'Титр' },
    kind: { en: 'Title sequence', ru: 'Титры' },
    format: '16:9 · 0:09',
    text: {
      en: 'A documentary title built around the gradual reveal of a handwritten word.',
      ru: 'Титр документального проекта, в котором постепенно проявляется рукописное слово.'
    },
    thumb: v5('sluzhenie-320.webp'),
    poster: [v5('sluzhenie-720.webp'), v5('sluzhenie-1280.webp')],
    media: { type: 'video', src: v5('sluzhenie.mp4'), loop: true },
    frames: frames('sluzhenie', 4)
  },
  {
    id: 'different-cards',
    side: 'a',
    title: { en: 'Different Cards', ru: 'Different Cards' },
    client: 'Different Cards',
    tags: ['design'],
    role: { en: 'Presentation design', ru: 'Дизайн презентации' },
    kind: { en: 'Presentation design', ru: 'Дизайн презентации' },
    format: '3 × 16:9',
    text: {
      en: 'A presentation for a travel format about a father and daughter. Bright color blocks and portraits carry the story across the slides.',
      ru: 'Презентация тревел-формата об отце и дочери. История держится на ярких цветовых блоках и портретах.'
    },
    thumb: v5('cards-1-320.webp'),
    poster: [v5('cards-1-720.webp'), v5('cards-1-1440.webp')],
    media: {
      type: 'images', images: [
        { src: [v5('cards-1-720.webp'), v5('cards-1-1440.webp')], alt: { en: 'Title slide', ru: 'Титульный слайд' }, w: 16, h: 9 },
        { src: [v5('cards-2-720.webp'), v5('cards-2-1440.webp')], alt: { en: 'About the format', ru: 'О формате' }, w: 16, h: 9 },
        { src: [v5('cards-3-720.webp'), v5('cards-3-1440.webp')], alt: { en: 'Production summary', ru: 'Итоги производства' }, w: 16, h: 9 }
      ]
    }
  },
  {
    id: 'personality-music',
    side: 'a',
    title: { en: 'Personality Music', ru: 'Personality Music' },
    client: 'Personality Music',
    tags: ['design'],
    role: { en: 'Poster', ru: 'Афиша' },
    kind: { en: 'Poster', ru: 'Афиша' },
    format: '16:9',
    text: {
      en: 'An event poster centered on a fine line drawing of a building.',
      ru: 'Афиша, построенная вокруг тонкого линейного рисунка здания.'
    },
    thumb: v5('personality-1-320.webp'),
    poster: [v5('personality-1-720.webp'), v5('personality-1-1440.webp')],
    media: {
      type: 'images', images: [
        { src: [v5('personality-1-720.webp'), v5('personality-1-1440.webp')], alt: { en: 'Personality Music event poster', ru: 'Афиша Personality Music' }, w: 16, h: 9 }
      ]
    }
  },
  {
    id: 'martini',
    side: 'a',
    title: { en: 'Martini', ru: 'Martini' },
    client: 'Martini',
    tags: ['design'],
    role: { en: 'Posters', ru: 'Афиши' },
    kind: { en: 'Posters', ru: 'Афиши' },
    format: '16:9 · 1:1.41',
    text: {
      en: 'Two posters for Martini Asti and Martini Picnic.',
      ru: 'Две афиши для Martini Asti и Martini Picnic.'
    },
    thumb: v5('martini-1-320.webp'),
    poster: [v5('martini-1-720.webp'), v5('martini-1-1600.webp')],
    media: {
      type: 'images', images: [
        { src: [v5('martini-1-720.webp'), v5('martini-1-1600.webp')], alt: { en: 'Martini Asti poster', ru: 'Афиша Martini Asti' }, w: 720, h: 405 },
        { src: [v5('martini-2-720.webp'), v5('martini-2-1600.webp')], alt: { en: 'Martini Picnic poster', ru: 'Афиша Martini Picnic' }, w: 720, h: 1018 }
      ]
    }
  },

  // B-side: independent work and experiments.
  {
    id: 'cover-music',
    side: 'b',
    title: { en: 'Music covers', ru: 'Обложки' },
    tags: ['design'],
    role: { en: 'Cover art', ru: 'Обложки' },
    kind: { en: 'Cover art', ru: 'Обложки' },
    format: '3 × 1:1',
    text: {
      en: 'Three covers built with layered imagery, exposed edges and fragments of type.',
      ru: 'Три обложки со слоями изображений, открытыми краями коллажа и фрагментами текста.'
    },
    thumb: v5('covers-1-320.webp'),
    poster: [v5('covers-1-720.webp'), v5('covers-1-1280.webp')],
    collage: [v5('covers-1-320.webp'), v5('covers-2-320.webp'), v5('covers-3-320.webp')],
    media: {
      type: 'images', images: [
        { src: [v5('covers-1-720.webp'), v5('covers-1-1280.webp')], alt: { en: 'White and black collage', ru: 'Чёрно-белый коллаж' }, w: 1, h: 1 },
        { src: [v5('covers-2-720.webp'), v5('covers-2-1280.webp')], alt: { en: 'Field and figure collage', ru: 'Коллаж с полем и фигурой' }, w: 1, h: 1 },
        { src: [v5('covers-3-720.webp'), v5('covers-3-900.webp')], alt: { en: 'Red character collage', ru: 'Коллаж с красным персонажем' }, w: 1, h: 1 }
      ]
    }
  },
  {
    id: 'qquali',
    side: 'b',
    title: { en: 'qquali / Metall', ru: 'qquali / Metall' },
    client: 'qquali',
    tags: ['motion'],
    role: { en: '3D & animation in Blender', ru: '3D и анимация в Blender' },
    kind: { en: '3D / Animation', ru: '3D / Анимация' },
    format: '4:3 · 0:20',
    text: {
      en: 'I made the 3D and animation in Blender for my friend qquali’s music snippet.',
      ru: 'Для сниппета моего друга qquali я сделал 3D и анимацию в Blender.'
    },
    thumb: v5('qquali-320.webp'),
    poster: [v5('qquali-720.webp'), v5('qquali-1280.webp')],
    media: { type: 'video', src: v5('qquali.mp4'), compact: v5('qquali-960.mp4'), sound: true, wave: './media/v6/qquali-wave.json', ratio: '4 / 3' },
    frames: frames('qquali', 6)
  },
  {
    id: 'podshar',
    side: 'b',
    title: { en: 'Podshar', ru: 'Podshar' },
    client: 'Podshar',
    tags: ['design'],
    role: { en: 'Graphics', ru: 'Графика' },
    kind: { en: 'Graphics', ru: 'Графика' },
    format: '2 × 2:1 · 1:1',
    text: {
      en: 'Graphics for track reviews, with two poster treatments and a standalone mark.',
      ru: 'Графика для разборов треков: две версии афиши и отдельный знак.'
    },
    thumb: v5('podshar-1-320.webp'),
    poster: [v5('podshar-1-720.webp'), v5('podshar-1-1280.webp')],
    media: {
      type: 'images', images: [
        { src: [v5('podshar-1-720.webp'), v5('podshar-1-1280.webp')], alt: { en: 'Track review poster', ru: 'Афиша разбора трека' }, w: 2, h: 1 },
        { src: [v5('podshar-2-720.webp'), v5('podshar-2-1280.webp')], alt: { en: 'Alternate track review poster', ru: 'Вторая версия афиши' }, w: 2, h: 1 },
        { src: [v5('podshar-3-720.webp'), v5('podshar-3-1279.webp')], alt: { en: 'Standalone black and white mark', ru: 'Отдельный чёрно-белый знак' }, w: 1, h: 1 }
      ]
    }
  },
  {
    id: 'field-notes',
    side: 'b',
    title: { en: 'Field notes', ru: 'Field notes' },
    tags: ['design'],
    role: { en: 'Photography / Graphics', ru: 'Фото / Графика' },
    kind: { en: 'Photography / Graphics', ru: 'Фото / Графика' },
    format: '10 × 16:9 / 3:2',
    text: {
      en: 'Ten photographs, from autumn textures and portraits to the night sky. Some carry marks, tracing lines and fragments of signal.',
      ru: 'Десять фотографий: осенние детали, портреты и ночное небо. На части кадров есть метки, линии и обрывки сигнала.'
    },
    thumb: v5('photo-3-320.webp'),
    poster: [v5('photo-3-720.webp'), v5('photo-3-1440.webp')],
    media: {
      type: 'images', photos: true, images: [
        ['photo-3', 'A flower crossed by a waveform', 'Цветок, пересечённый волной', 16, 9],
        ['photo-1', 'Dry plants with fine tracking boxes', 'Сухие травы с рамками трекинга', 16, 9],
        ['photo-2', 'Autumn branches with a field of white squares', 'Осенние ветки и поле белых квадратов', 16, 9],
        ['photo-4', 'Trees with sharp blocks of color', 'Деревья с резкими цветными блоками', 16, 9],
        ['photo-5', 'A solar panel against the sky', 'Солнечная панель на фоне неба', 16, 9],
        ['photo-6', 'A figure in a field with a line of signal', 'Фигура в поле и линия сигнала', 3, 2],
        ['photo-7', 'A field with utility poles', 'Поле с опорами линий', 16, 9],
        ['photo-8', 'A figure seated among grasses', 'Фигура среди трав', 3, 2],
        ['photo-9', 'Clouds over a field of stars', 'Облака над звёздным полем', 3, 2],
        ['photo-10', 'A second exposure of the night sky', 'Второй кадр ночного неба', 3, 2]
      ].map(([name, en, ru, w, h]) => ({ src: [v5(`${name}-720.webp`), v5(`${name}-1440.webp`)], alt: { en, ru }, w, h }))
    }
  }
];

// Products are separate from cases: they have their own pages.
export const products = [
  {
    id: 'slub',
    href: './products/slub/',
    title: 'slub',
    kind: { en: 'Audio plugin · in development', ru: 'Аудиоплагин · в разработке' },
    text: { en: 'Play with samples, slices and loops.', ru: 'Игра с сэмплами, слайсами и лупами.' }
  }
];
