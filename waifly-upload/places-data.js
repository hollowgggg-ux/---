/*
 * Справочные карточки «Питание / Ночёвки».
 * Координаты — [широта, долгота]. Данные проверены 19.12.2026;
 * Рейтинги, цены и расписание динамических источников могут меняться.
 * Фотографии не копируются локально: карточка связана с исходной галереей.
 */
window.PLACE_DATA = [
  {
    id: 'tytla', name: 'Тутла', short: 'Тутла', kind: 'meal', city: 'Чебоксары',
    address: 'ул. Ленинградская, 22',
    coords: [56.143538, 47.248284], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Ежедневно 09:00–21:00 · официальный сайт',
    price: 'Средний чек 250 ₽ · 2ГИС; в отзыве 08.11.2026 указано около 800 ₽ на двоих',
    rating: '4,9 · 357 оценок · 2ГИС (данные динамические)',
    reviews: [
      { date: '08.11.2026', text: 'Анна Григорьева: хвалит персонал и музыку, указывает около 800 ₽ на двоих.', source: '2ГИС', url: 'https://2gis.ru/cheboksary/firm/70000001090254558/tab/reviews' }
    ],
    photo: { url: 'https://i9.photo.2gis.com/photo-gallery/52cf72f4-df06-4b62-afdc-d84781ad562a.jpg', caption: '2ГИС · фотография гостьи, 21.11.2024' },
    sourceUrl: 'https://2gis.ru/cheboksary/firm/70000001090254558',
    galleryUrl: 'https://2gis.ru/cheboksary/gallery/firm/70000001090254558',
    reviewsUrl: 'https://2gis.ru/cheboksary/firm/70000001090254558/tab/reviews',
    officialUrl: 'https://tytla.ru/stolovaya', officialLabel: 'Официальный сайт',
    note: 'Указана ветка Ленинградская, 22. Отзывы о другой ветке на Президентском бульваре не смешаны с ней. Перед выездом проверьте график и чек.'
  },
  {
    id: 'samovar', name: 'Самовар', short: 'Самовар', kind: 'meal', city: 'Сатка',
    address: 'ул. 50 лет ВЛКСМ, 2',
    coords: [55.045752, 58.981532], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Ежедневно 08:00–21:00 · завтрак с 08:00',
    price: 'Бизнес-ланч по Zoon: вт–пт 300 ₽, пн 330 ₽; 2ГИС: 330 ₽ (динамические данные)',
    rating: '4,9 · 451 отзыв · 207 фото · 2ГИС (данные динамические)',
    reviews: [
      { date: '04.08.2026', text: 'Отрицательный отзыв о лагмане и говяжьей печени; это мнение гостя, а не проверенный факт.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054215295/tab/reviews' },
      { date: '2026', text: 'Свежие положительные отзывы в целом хвалят домашнюю еду и атмосферу; полный список — по ссылке.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054215295/tab/reviews' }
    ],
    photo: { url: 'https://i9.photo.2gis.com/photo-gallery/0e2fd40b-4d29-4110-a539-46184c0719f1.jpg', caption: '2ГИС · фотография владельца, 18.01.2025' },
    sourceUrl: 'https://2gis.ru/satka/firm/70000001054215295',
    galleryUrl: 'https://2gis.ru/satka/gallery/firm/70000001054215295',
    reviewsUrl: 'https://2gis.ru/satka/firm/70000001054215295/tab/reviews',
    officialUrl: 'https://satka.spravker.ru/org/samovar.htm', officialLabel: 'Адрес и график · Spravker',
    note: 'Не использовать фотографии других заведений с названием «Самовар»: ветка здесь — именно Сатка, 50 лет ВЛКСМ, 2.'
  },
  {
    id: 'pelmennaya', name: 'Пельменная', short: 'Пельменная', kind: 'meal', city: 'Сатка',
    address: 'ул. Индустриальная, 2Б',
    coords: [55.041715, 58.976256], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: '2ГИС: ежедневно 09:00–19:00 · RestaurantGuru: пн–пт 09:00–18:00, выходные закрыто',
    price: 'Средний чек 250 ₽ · 2ГИС; Сергей Пясецкий 27.08.2025: 860 ₽ на троих',
    rating: '4,4 · 55 оценок · 2ГИС (данные динамические)',
    reviews: [
      { date: '15.12.2026', text: 'Городской житель: сколотая посуда, поведение персонала и блюда; отрицательный отзыв.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054223278/tab/reviews' },
      { date: '24.09.2026', text: 'Никита1: «Очень вкусно и отзывчивые люди, рекомендую».', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054223278/tab/reviews' },
      { date: '27.08.2025', text: 'Сергей Пясецкий: салаты и второе, нормальные цены — 860 ₽ на троих.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054223278/tab/reviews' }
    ],
    photo: { url: 'https://i5.photo.2gis.com/images/branch/0/30258560089533712_2e36.jpg', caption: '2ГИС · галерея заведения' },
    sourceUrl: 'https://2gis.ru/satka/firm/70000001054223278',
    galleryUrl: 'https://2gis.ru/satka/gallery/firm/70000001054223278',
    reviewsUrl: 'https://2gis.ru/satka/firm/70000001054223278/tab/reviews',
    officialUrl: 'https://restaurantguru.com/amp/Pelmennaya-Satka', officialLabel: 'График · RestaurantGuru',
    note: 'График расходится между источниками. Отзывы смешанные; перед поездкой лучше позвонить и уточнить работу.'
  },
  {
    id: 'kvinta', name: 'Квинта', short: 'Квинта', kind: 'stay', city: 'Чебоксары',
    address: 'просп. Мира, 76Б',
    coords: [56.113304, 47.269219], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Официальный сайт: круглосуточный доступ · 2ГИС: уточняйте заселение',
    price: 'Официальный сайт: от 400 ₽/сутки · 2ГИС: от 1150 ₽ — существенное расхождение',
    rating: '3,9 · 53 оценки · 2ГИС; официальный рейтинг 7,7/10 содержит повторяющиеся отзывы виджета',
    reviews: [
      { date: '03.12.2026', text: 'Положительный отзыв гостя; полный текст доступен в карточке 2ГИС.', source: '2ГИС', url: 'https://2gis.ru/cheboksary/firm/7459615163988321/tab/reviews' },
      { date: '24.02.2026', text: 'Отзыв утверждает проблемы с чистотой и оплату за положительный отзыв; утверждения гостя не подтверждены.', source: '2ГИС', url: 'https://2gis.ru/cheboksary/firm/7459615163988321/tab/reviews' }
    ],
    photo: { url: 'https://i8.photo.2gis.com/photo-gallery/c0a88db2-fa07-48af-8435-b5079fba75a9.jpg', caption: '2ГИС · фотография с сайта компании, 22.12.2025' },
    sourceUrl: 'https://2gis.ru/cheboksary/firm/7459615163988321',
    galleryUrl: 'https://2gis.ru/cheboksary/gallery/firm/7459615163988321',
    reviewsUrl: 'https://2gis.ru/cheboksary/firm/7459615163988321/tab/reviews',
    officialUrl: 'https://hostel-21.ru/', officialLabel: 'Официальный сайт',
    note: 'Wi-Fi, уборка и замена белья указаны на официальном сайте. Цену и условия заселения нужно подтвердить до брони.'
  },
  {
    id: 'edem', name: 'Эдем', short: 'Эдем', kind: 'stay', city: 'Уфа',
    address: 'ул. Кирова, 15/1',
    coords: [54.731897, 55.951415], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Круглосуточно · заселение 24/7',
    price: 'Бронирование от 1320 ₽ · 2ГИС; на странице также от 700 ₽ и другие тарифы 1200–3300 ₽',
    rating: '4,8–4,9 · 327 оценок · 2ГИС (значения динамические)',
    reviews: [
      { date: '2026', text: 'Свежие отзывы в целом положительные; в одном отзыве об эконом-номере упомянут общий туалет на этаже.', source: '2ГИС', url: 'https://2gis.ru/ufa/firm/70000001078709373/tab/reviews' }
    ],
    photo: { url: 'https://i3.photo.2gis.com/photo-gallery/71779977-f9fa-4a90-af21-fa9ccb38efa3.jpg', caption: '2ГИС · фотография владельца, 04.09.2026' },
    sourceUrl: 'https://2gis.ru/ufa/firm/70000001078709373',
    galleryUrl: 'https://2gis.ru/ufa/gallery/firm/70000001078709373',
    reviewsUrl: 'https://2gis.ru/ufa/firm/70000001078709373/tab/reviews',
    officialUrl: 'https://edem-ufa.ru/', officialLabel: 'Официальный сайт',
    note: 'Цена зависит от категории номера и дат. Уточните, входит ли туалет и душ в конкретный вариант.'
  },
  {
    id: 'victoria', name: 'Виктория', short: 'Виктория', kind: 'stay', city: 'Сатка',
    address: 'ул. Калинина, 6',
    coords: [55.049497, 58.968142], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Кафе-бар 07:30–23:00 · официальный сайт; время заселения и выезда не подтверждено',
    price: 'Официальный сайт: одноместный 2700 ₽; двухместный 1500 ₽/чел. или 3000 ₽/номер; двухместный в блоке 1200 ₽/чел. или 2400 ₽/номер; люкс 3500/4000 ₽; полулюкс 2800 ₽. Проверено 19.12.2026',
    rating: '4,8 · 33 оценки · 15 отзывов · 60 фото · 2ГИС',
    reviews: [
      { date: 'июнь 2025', text: 'Гость упомянул грязные ковры, отсутствие кондиционера, платную парковку и уборку по запросу.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001053005273/tab/reviews' },
      { date: 'август 2026', text: 'Отзыв снова отмечает отсутствие кондиционера; это мнение гостя.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001053005273/tab/reviews' }
    ],
    photo: { url: 'https://i6.photo.2gis.com/photo-gallery/bae1ed60-2e96-4d7c-b9a4-fe641c58749c.jpg', caption: '2ГИС · фотография владельца, 16.01.2025' },
    sourceUrl: 'https://2gis.ru/satka/firm/70000001053005273',
    galleryUrl: 'https://2gis.ru/satka/gallery/firm/70000001053005273',
    reviewsUrl: 'https://2gis.ru/satka/firm/70000001053005273/tab/reviews',
    officialUrl: 'https://hotel-satka.ru/', officialLabel: 'Официальный сайт и тарифы',
    note: 'На сайте указаны прачечная, охраняемая парковка, баня/сауна и другие услуги. Наличие кондиционера и лифта стоит уточнить.'
  },
  {
    id: 'rodnik', name: 'Родник', short: 'Родник', kind: 'stay', city: 'М-5 · 1704 км',
    address: 'М-5 Урал, 1704-й километр, Саткинский район',
    coords: [55.0621226, 59.1568189], coordStatus: 'approximate',
    coordNote: 'ПРИМЕРНО: OSM tourism=motel «Родник»; въезд и точную точку уточните',
    hours: 'Яндекс.Карты: круглосуточно · Spravker: ежедневно 06:00–01:00',
    price: 'Текущая цена не подтверждена · старый rting.tour от 1200 ₽ не используем как актуальный',
    rating: 'Гостиница 4,7 · 87 отзывов · Яндекс.Карты; кафе 4,7 · 230 оценок',
    reviews: [
      { date: 'дата не указана', text: 'Евгений Корнилов хвалит баню и кафе, упоминает магазин сувениров и родник; полный отзыв — на Яндекс.Картах.', source: 'Яндекс.Карты', url: 'https://yandex.ru/maps/org/rodnik/118784138459/' }
    ],
    photo: { url: 'https://avatars.mds.yandex.net/get-altay/3598710/2a000001822450fa140ad84523b3c9163281/L_height', caption: 'Яндекс.Карты · превью карточки организации' },
    sourceUrl: 'https://yandex.ru/maps/org/rodnik/118784138459/',
    galleryUrl: 'https://yandex.ru/maps/org/rodnik/118784138459/',
    reviewsUrl: 'https://yandex.ru/maps/org/rodnik/118784138459/',
    officialUrl: 'https://satka.spravker.ru/stolovyie/rodnik-1.htm', officialLabel: 'Адрес и график · Spravker',
    note: 'Координаты взяты из OSM как приблизительный ориентир мотеля «Родник». Координаты «Дома Рыбака» с этим объектом не смешаны. Перед ночёвкой позвоните и подтвердите въезд, цену и наличие мест.'
  },
  {
    id: 'usadba', name: 'Усадьба', short: 'Усадьба', kind: 'meal', city: 'Межевой',
    address: 'ул. 1 Мая, 40',
    coords: [55.168867, 58.778721], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Ежедневно 09:00–19:00 · Spravker',
    price: 'Цена и бизнес-ланч не подтверждены · 2ГИС не даёт актуальный чек',
    rating: '4,1 · 17 оценок · 2ГИС (данные динамические)',
    reviews: [],
    reviewNote: 'Тексты отзывов не извлечены: откройте карточку отзывов 2ГИС. Старый Zoon 3,0/1 оценка не считается актуальным рейтингом.',
    photo: null,
    sourceUrl: 'https://2gis.ru/miass/firm/70000001051829533',
    galleryUrl: 'https://2gis.ru/miass/gallery/firm/70000001051829533',
    reviewsUrl: 'https://2gis.ru/miass/firm/70000001051829533/tab/reviews',
    officialUrl: 'https://satka.spravker.ru/kafe/usadba-1.htm', officialLabel: 'Адрес и график · Spravker',
    note: 'В справочниках указаны бизнес-ланч, Wi-Fi и детская комната, но актуальные цены, фотографии и тексты отзывов не подтверждены.'
  },
  {
    id: 'aquarela', name: 'Акварела', short: 'Акварела', kind: 'meal', city: 'Сатка',
    address: 'ДК Строитель, ул. Солнечная, 4',
    coords: [55.034197, 58.979650], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: '2ГИС: 10:00–02:00 · Spravker: пн–чт 10:00–00:00, пт–сб 10:00–02:00, вс 10:00–00:00 · ya74: ежедневно 10:00–23:00',
    price: '2ГИС: чек 950 ₽, ланч от 249 ₽; Zoon: завтрак 160 ₽, борщ + пельмени 639 ₽, пельмени на ужин 349 ₽ (динамические данные)',
    rating: '4,5 подтверждённый · 147 оценок · 2ГИС (ранее 4,1/95)',
    reviews: [
      { date: '08.11.2026 / 23.11.2026', text: 'В отзывах есть положительные и отрицательные оценки; полный список содержит обе позиции.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054279352/tab/reviews' },
      { date: '19.07 / 19.04 / 09.02 / 23.11.2026', text: 'Отрицательные отзывы отмечены в источнике; не представляем их как единственное мнение гостей.', source: '2ГИС', url: 'https://2gis.ru/satka/firm/70000001054279352/tab/reviews' }
    ],
    photo: { url: 'https://i6.photo.2gis.com/images/branch/0/30258560083546412_5cd8.jpg', caption: '2ГИС · галерея заведения' },
    sourceUrl: 'https://2gis.ru/satka/firm/70000001054279352',
    galleryUrl: 'https://2gis.ru/satka/gallery/firm/70000001054279352',
    reviewsUrl: 'https://2gis.ru/satka/firm/70000001054279352/tab/reviews',
    officialUrl: 'https://satka.spravker.ru/pitstserii/aquarela.htm', officialLabel: 'Описание и график · Spravker',
    note: 'График и цены расходятся по источникам. Уточните работу в день приезда; старые отзывы Spravker не используются как текущие.'
  },
  {
    id: 'na-torgovoy', name: 'На Торговой', short: 'На Торговой', kind: 'stay', city: 'Сатка',
    address: 'ул. Торговая, 6',
    coords: [55.054003, 58.985730], coordStatus: 'directory',
    coordNote: 'координаты 2ГИС',
    hours: 'Круглосуточная стойка регистрации · 2ГИС / ESBD',
    price: '2ГИС: от 1500 ₽ · 101hotels: старый тариф 2950 ₽ · другие агрегаторы показывают 2200–4791 ₽',
    rating: '4,6 · 102 оценки · 2ГИС; Zoon 1,5/1 и 101hotels 9,3/122 — старые/незнакомые данные',
    reviews: [],
    reviewNote: 'Тексты актуальных отзывов 2ГИС не извлечены; откройте карточку отзывов. Старые жалобы и рейтинги разных агрегаторов не смешаны.',
    photo: { url: 'https://i8.photo.2gis.com/images/branch/0/30258560076327356_f08f.jpg', caption: '2ГИС · галерея гостевого дома' },
    sourceUrl: 'https://2gis.ru/satka/firm/70000001054024999',
    galleryUrl: 'https://2gis.ru/satka/gallery/firm/70000001054024999',
    reviewsUrl: 'https://2gis.ru/satka/firm/70000001054024999/tab/reviews',
    officialUrl: 'https://satka.esbd.ru/hotel/gostinica_gostevoj_dom_7681', officialLabel: 'Справочник · ESBD',
    note: 'Цена и условия оплаты сильно различаются. Перед бронированием уточните итоговую стоимость, предоплату и наличие мест.'
  }
];
