# Графика для кабинета: промпты под готовые места на странице

Кабинет уже собран в коде (`/workspace`). Сейчас на его местах стоит существующая графика и типографика. Каждый файл ниже заменяет конкретное место, оно указано в строке «Куда». Пока файла нет, страница работает как сейчас.

Как пользоваться:

1. Генерируй по одному промпту за раз в своём генераторе, где можно приложить образец. К каждому запросу прикладывай `public/assets/editorial/contact.webp` (обложка кабинета) и `public/assets/editorial/hero.webp` как образцы стиля. Когда будет готов лист персонажа A1, прикладывай и его, иначе мальчик «уплывает».
2. Сохраняй PNG в `art/inbox/` под именем из заголовка. Переведу в webp, нарежу размеры и подключу сам.
3. Порядок такой: A1, затем B (даёт движение камеры на обложке), затем C, D, E. Приоритет каждого блока указан в заголовке.

Генераторы иногда отказываются рисовать ребёнка рядом с рулеткой. Если так случится, добавь в промпт `drawn as a slim young man of about 19-20`. Кроссовки везде без чужих логотипов, с маленькой розовой V.

---

## Общий блок стиля (вставляй в начало каждого промпта)

```
STYLE REFERENCE: the attached illustrations. Keep their exact hand: manga-style character with clean black ink outlines and cel shading; painterly digital textures; heavily engraved antique gold with guilloche and filigree engraving and worn patina; a hot pink (#FF1F7A) braided rope with a clearly visible weave; matte black fabric with frayed cream canvas edges, hot pink spray-paint strokes and splatter; cream paper with fine gold and black guilloche rosettes. Palette strictly black, cream, hot pink and antique gold. No text, no letters, no numbers, no logos, no brand marks, no watermark.
```

---

## A. Лист персонажа (первым, обязательно)

### A1-character.png
Куда: в код не идёт. Это образец, который держит мальчика одинаковым во всех следующих картинках.
Формат: 3:2, 2400 × 1600, кремовая бумага.
```
Character reference sheet of the hero from the attached illustrations: the same face, dark brown bob haircut with bangs, large dark eyes, calm confident expression. Outfit: black satin bomber jacket with a small crescent-moon patch on the left sleeve, white t-shirt, black loose cargo trousers, plain grey sneakers with no brand logo and a small hot pink V on the side panel. Show a full-body turnaround (front, three-quarter, side, back) in one row; below it six head studies (calm, smiling, focused reading, surprised, sly grin, determined); and three hand studies holding the hot pink braided rope (pinch, wrap around the fingers, two hands pulling). Even studio lighting, every figure at the same scale, generous spacing on plain cream paper.
```

---

## B. Обложка кабинета слоями (приоритет 1: кино и глубина)

Куда: верх `/workspace`. Сейчас там одна плоская картинка `contact.webp`. Из четырёх слоёв соберу сцену: камера медленно наезжает, мальчик, шнур и бумага двигаются на разной глубине за курсором и скроллом, шнур натягивается, когда у вас новая станция.

Кадр в точности как у `contact.webp` (1586 × 992). Все четыре файла одного размера, 3172 × 1984. Слои B2–B4 на прозрачном фоне.

### B1-contact-back.png — фон
```
Recreate only the background of the attached cover (contact.webp) at exactly the same framing: the black fabric with hot pink spray strokes on the left, the torn cream canvas edge, the cream paper on the right with gold and black guilloche rosettes. Remove the hero, the rope and the brass eyelet entirely and paint the areas behind them naturally. Same light, texture and palette.
```

### B2-contact-hero.png — мальчик
```
Recreate only the hero from the attached cover (contact.webp) in exactly the same pose, position and scale: leaning in from the left, pulling the hot pink braided rope with one hand. Draw only the hero and the short piece of rope inside his fist. Transparent background, no fabric, no eyelet, no paper.
```

### B3-contact-cord.png — шнур и люверс
```
Only the brass eyelet set in the torn canvas edge and the hot pink braided rope running from it, in exactly the positions of the attached cover (contact.webp), the rope ending in the same knot with the small cream bead. Transparent background, nothing else.
```

### B4-contact-front.png — передний план
```
Only foreground particles for the attached cover (contact.webp): a few hot pink spray splatters and drips, fine gold dust drifting in the light, two loose frayed canvas threads crossing the lower left corner. Transparent background, nothing else.
```

---

## C. Пять станций нити (приоритет 2)

Куда: раздел «Ваши нити». У каждой заявки слева сейчас крупная римская цифра станции. Её место займёт картинка станции, цифра останется поверх. Пять картинок рассказывают одну историю: заявка от бирки до печати.

Пять квадратов 1600 × 1600 на прозрачном фоне, одинаковые масштаб и свет. В каждом промпте меняй только последнюю строку. Названия станций те же, что на сайте.

```
Square vignette, transparent background, the hero shown from the waist up unless stated, the same scale and light in every vignette of the series; the hot pink braided rope always enters from the left edge and leaves at the right edge at the same height.
```
- `C1-station-tied.png` (I. Бирка привязана): `A brass luggage tag with a completely blank engraved plate is tied onto the rope with a firm knot; only the hero's hand tightening the knot is visible.`
- `C2-station-read.png` (II. Бриф под лупой): `The hero studies a cream sheet of paper through a brass magnifying glass, one eye enlarged in the lens, the rope over his shoulder.`
- `C3-station-confirmed.png` (III. Бриф подтверждён): `The hero presses a brass hand stamp onto the cream sheet, leaving a crisp hot pink V mark, a satisfied half smile.`
- `C4-station-introduced.png` (IV. Знакомство): `Two hands from opposite edges of the frame each hold one end of the rope and pull it straight, the left in a black satin bomber sleeve, the right in a charcoal suit sleeve with a gold cufflink; no faces.`
- `C5-station-sealed.png` (V. Печать поставлена): `The rope is tied in a tight square knot and sealed with a hot pink wax seal stamped with a V; the brass tag hangs below; no character.`

---

## D. Колода рынков (приоритет 3)

Куда: раздел «Рынки и провайдеры». Сейчас карты типографские, на кремовом поле с золотой рамкой. Рамка и рубашка превратят их в настоящую колоду. Название страны, валюта и провайдеры остаются живым текстом поверх.

### D1-card-face.png — лицо карты
Формат: 5:7, 1000 × 1400.
```
The face of a luxury playing card, front view, perfectly flat and symmetrical: cream card stock with an engraved antique gold border, small guilloche rosettes in the four corners, a thin hot pink inner line, and a large completely empty cream field in the centre. No suit symbols, no text. Even light, no perspective, no shadow outside the card.
```

### D2-card-back.png — рубашка
Формат: 5:7, 1000 × 1400.
```
The back of the same luxury playing card, front view, perfectly flat and symmetrical: matte black with a dense gold guilloche pattern mirrored around the centre, the V casino chip from the illustrations in the middle, a few hot pink spray strokes crossing one corner like a street tag. Even light, no perspective, no shadow outside the card.
```

---

## E. Партнёры и отправка (приоритет 4)

### E1-partner-wall.png — стена партнёра
Куда: раздел «Приведите сделку, разделите доход», правая колонка. Стикер с вашей ссылкой будет наклеен на эту стену кодом. Сейчас вместо неё стоит розовый мазок.
Формат: 3:2, 2400 × 1600.
```
Night street scene, waist-up, flash-lit like a street photo: the hero has just slapped a large completely blank cream sticker onto black fabric stretched like a wall and is stepping back, a spray can in the other hand; fresh hot pink spray tag strokes and drips around the sticker; the pink rope looped over his shoulder. Energetic graffiti culture. Leave the sticker completely blank and keep the area around it uncluttered.
```

### E2-send.png — после отправки
Куда: экран после отправки заявки, рядом со ссылкой «Кабинет готов», и пустой кабинет у нового посетителя.
Формат: квадрат 2048 × 2048, прозрачный фон.
```
Close-up of the hero's two hands tying a brass luggage tag onto the hot pink braided rope, the tag plate turned to the viewer and completely blank, the rope running out of frame on both sides. Dramatic side light, crisp engraving on the tag. Transparent background.
```
