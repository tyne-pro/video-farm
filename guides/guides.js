// ============================================================================
// Гайды фермы: одни и те же тексты в программе (uk/ru/en) и на странице кабинета (9 языков).
// По этим же текстам ферма сама собирает видео к гайдам: scripts/guide-videos.mjs.
// ============================================================================

/** Порядок карточек. pro — что из гайда требует Premium или Pro, подсказка под шагами */
export const GUIDE_IDS = ['start', 'cut', 'script', 'style', 'timeline', 'help']
/** На этих языках есть видео; остальные смотрят английское */
export const VIDEO_LANGS = ['uk', 'ru', 'en']
export const videoLang = (lang) => (VIDEO_LANGS.includes(lang) ? lang : 'en')

// Гайд: [название, подзаголовок, [[шаг, пояснение], …], подсказка]
const G = {
  uk: {
    start: ['Перший ролик за 3 хвилини', 'Встановлення → відео → готовий файл', [
      ['Постав програму', 'На сторінці ферми натисни «Завантажити» для Mac або Windows і відкрий TyneFarm. Решту вона докачає сама.'],
      ['Підключи кабінет', 'Кнопка «Підключити кабінет» відкриє програму і передасть їй твій тариф. Це один раз.'],
      ['Дай тему і відео', 'Вибери «Порізати готове відео», впиши тему й перетягни файл. Він іде одразу в програму, не в інтернет.'],
      ['Натисни «Створити ролик»', 'Програма виріже паузи, додасть хук, субтитри й стікери. Готовий файл лежить у папці «Готово».'],
    ], 'У демо можна зробити один ролик до хвилини.'],
    cut: ['Порізати готове відео', 'Паузи, субтитри, хук, зуми', [
      ['Запиши одним дублем', 'Говори як зручно, з паузами й обмовками. Тиша зникне сама, звук вирівняється.'],
      ['Впиши хук або залиш порожнім', 'До 10 слів на перші секунди. Порожнє поле означає, що хук напише ШІ за твоєю темою.'],
      ['Увімкни зуми кадру', 'Кадр наближається приблизно раз на 10 секунд, і ролик не виглядає статичним.'],
      ['Почни з чернетки', 'Галочка «Спершу чернетка» збирає 540p за кілька секунд. Поправ текст і тільки тоді роби фінал.'],
    ], 'У Pro можна покласти до 10 відео одразу: кожне стане окремим роликом.'],
    script: ['Ролик за інструкцією', 'Тема → текст → кадри зі стоку', [
      ['Вибери «Згенерувати за інструкцією»', 'Власне відео не потрібне: досить теми.'],
      ['Опиши тему і побажання', 'Наприклад: «5 помилок у догляді за шкірою», а в побажаннях — «без жаргону, у кінці заклик зберегти».'],
      ['Додай свої матеріали, якщо є', 'Фото й кліпи стануть екранами. Порожні екрани закриють кадри з безплатних стоків або живий фон.'],
      ['Озвуч голосом', 'У редакторі вкладка «Озвучка» прочитає текст голосом і поставить субтитри під нього.'],
    ], 'Автори стокових кадрів показані під готовим роликом.'],
    style: ['Стиль: субтитри, переходи, накладки', 'Що дає кожна опція, з прикладами', [
      ['Анімація слів', 'Караоке підсвічує слово, яке звучить. Друкарка набирає текст. «3D навколо голови» обертає слова по колу.'],
      ['Хук і переходи', 'Великий заголовок або кінетичний текст тримають перші секунди. Зум-блюр, шторка й хлист з’єднують кадри.'],
      ['Накладки', 'Смужка прогресу, емодзі-рулон, підпис автора і фінальний заклик вмикаються окремо.'],
      ['Формати за один раз', 'На вкладці «Вихід» познач 9:16, 4:5, 1:1 і 16:9. Програма збере кожен окремим файлом.'],
    ], 'Вибрав опцію — прев’ю одразу показує місце, де її видно.'],
    timeline: ['Таймлайн і озвучка', 'Різати, рухати, замінити голос', [
      ['Відкрий ролик у редакторі', '«Мої ролики й редактор» → «Редагувати». Прев’ю показує той самий кадр, що буде у файлі.'],
      ['Ріж і рухай', 'S розрізає під курсором, ⌫ видаляє, кліпи перетягуються мишкою. Субтитри й стікери їдуть за монтажем.'],
      ['Правь текст', 'Натисни на субтитр на доріжці. Клік по слову вмикає або вимикає акцент.'],
      ['Заміни голос', 'Вкладка «Озвучка»: вибери голос і режим «Замінити звук» або «Поверх».'],
    ], '⌘Z повертає будь-яку правку. Усе зберігається саме.'],
    help: ['Якщо щось не працює', 'Перевірка системи, типові помилки, Mac і Windows', [
      ['Відкрий «Систему»', 'Програма покаже, що готове, а що ні: браузер для рендеру, розпізнавання мови, озвучка, місце на диску.'],
      ['Натисни «Полагодити»', 'Вона запустить кожну частину, перекачає тільки зламане і збере тестовий ролик на 3 секунди.'],
      ['Сторінка не бачить програму', 'Відкрий TyneFarm і зачекай кілька секунд. Safari не пускає сторінку до програми: візьми Chrome, Edge або Arc.'],
      ['Система блокує запуск', 'Mac: встанови командою зі сторінки ферми. Windows: у вікні SmartScreen натисни «Докладніше» → «Виконати в будь-якому разі».'],
    ], 'Не допомогло? У вікні програми є кнопка «Скопіювати звіт для підтримки».'],
  },
  ru: {
    start: ['Первый ролик за 3 минуты', 'Установка → видео → готовый файл', [
      ['Поставь программу', 'На странице фермы нажми «Скачать» для Mac или Windows и открой TyneFarm. Остальное она докачает сама.'],
      ['Подключи кабинет', 'Кнопка «Подключить кабинет» откроет программу и передаст ей твой тариф. Это один раз.'],
      ['Дай тему и видео', 'Выбери «Порезать готовое видео», впиши тему и перетащи файл. Он идёт сразу в программу, не в интернет.'],
      ['Нажми «Создать ролик»', 'Программа вырежет паузы, добавит хук, субтитры и стикеры. Готовый файл лежит в папке «Готово».'],
    ], 'В демо можно сделать один ролик до минуты.'],
    cut: ['Порезать готовое видео', 'Паузы, субтитры, хук, зумы', [
      ['Запиши одним дублем', 'Говори как удобно, с паузами и оговорками. Тишина исчезнет сама, звук выровняется.'],
      ['Впиши хук или оставь пустым', 'До 10 слов на первые секунды. Пустое поле значит, что хук напишет ИИ по твоей теме.'],
      ['Включи зумы кадра', 'Кадр приближается примерно раз в 10 секунд, и ролик не выглядит статичным.'],
      ['Начни с черновика', 'Галочка «Сначала черновик» собирает 540p за несколько секунд. Поправь текст и только потом делай финал.'],
    ], 'В Pro можно положить до 10 видео сразу: каждое станет отдельным роликом.'],
    script: ['Ролик по инструкции', 'Тема → текст → кадры из стока', [
      ['Выбери «Сгенерировать по инструкции»', 'Своё видео не нужно: достаточно темы.'],
      ['Опиши тему и пожелания', 'Например: «5 ошибок в уходе за кожей», а в пожеланиях — «без жаргона, в конце призыв сохранить».'],
      ['Добавь свои материалы, если есть', 'Фото и клипы станут экранами. Пустые экраны закроют кадры из бесплатных стоков или живой фон.'],
      ['Озвучь голосом', 'В редакторе вкладка «Озвучка» прочитает текст голосом и поставит субтитры под него.'],
    ], 'Авторы стоковых кадров показаны под готовым роликом.'],
    style: ['Стиль: субтитры, переходы, накладки', 'Что даёт каждая опция, с примерами', [
      ['Анимация слов', 'Караоке подсвечивает слово, которое звучит. Печатная машинка набирает текст. «3D вокруг головы» вращает слова по кругу.'],
      ['Хук и переходы', 'Большой заголовок или кинетический текст держат первые секунды. Зум-блюр, шторка и хлыст соединяют кадры.'],
      ['Накладки', 'Полоска прогресса, эмодзи-рулон, подпись автора и финальный призыв включаются отдельно.'],
      ['Форматы за один раз', 'На вкладке «Выход» отметь 9:16, 4:5, 1:1 и 16:9. Программа соберёт каждый отдельным файлом.'],
    ], 'Выбрал опцию — превью сразу показывает место, где её видно.'],
    timeline: ['Таймлайн и озвучка', 'Резать, двигать, заменить голос', [
      ['Открой ролик в редакторе', '«Мои ролики и редактор» → «Редактировать». Превью показывает тот же кадр, что будет в файле.'],
      ['Режь и двигай', 'S разрезает под курсором, ⌫ удаляет, клипы перетаскиваются мышкой. Субтитры и стикеры едут за монтажом.'],
      ['Правь текст', 'Нажми на субтитр на дорожке. Клик по слову включает или выключает акцент.'],
      ['Замени голос', 'Вкладка «Озвучка»: выбери голос и режим «Заменить звук» или «Поверх».'],
    ], '⌘Z возвращает любую правку. Всё сохраняется само.'],
    help: ['Если что-то не работает', 'Проверка системы, типичные ошибки, Mac и Windows', [
      ['Открой «Систему»', 'Программа покажет, что готово, а что нет: браузер для рендера, распознавание речи, озвучка, место на диске.'],
      ['Нажми «Починить»', 'Она запустит каждую часть, перекачает только сломанное и соберёт тестовый ролик на 3 секунды.'],
      ['Страница не видит программу', 'Открой TyneFarm и подожди несколько секунд. Safari не пускает страницу к программе: возьми Chrome, Edge или Arc.'],
      ['Система блокирует запуск', 'Mac: установи командой со страницы фермы. Windows: в окне SmartScreen нажми «Подробнее» → «Выполнить в любом случае».'],
    ], 'Не помогло? В окне программы есть кнопка «Скопировать отчёт для поддержки».'],
  },
  en: {
    start: ['Your first clip in 3 minutes', 'Install → video → finished file', [
      ['Install the app', 'On the farm page press Download for Mac or Windows and open TyneFarm. It downloads the rest by itself.'],
      ['Connect the cabinet', 'The “Connect the cabinet” button opens the app and passes your plan to it. You do this once.'],
      ['Add a topic and a video', 'Choose “Cut a ready video”, type the topic and drop the file. It goes straight to the app, not to the internet.'],
      ['Press “Make the clip”', 'The app cuts the pauses and adds a hook, captions and stickers. The file is in the Ready folder.'],
    ], 'The demo makes one clip of up to a minute.'],
    cut: ['Cut a ready video', 'Pauses, captions, hook, zooms', [
      ['Record in one take', 'Talk as you like, with pauses and slips. Silence disappears by itself and the sound is levelled.'],
      ['Type a hook or leave it empty', 'Up to 10 words for the first seconds. Leave it empty and AI writes one from your topic.'],
      ['Turn on frame zooms', 'The frame moves closer about every 10 seconds, so the clip never looks static.'],
      ['Start with a draft', '“Draft first” renders 540p in a few seconds. Fix the text, then make the final.'],
    ], 'With Pro you can drop up to 10 videos at once: each becomes its own clip.'],
    script: ['A clip from a brief', 'Topic → text → stock footage', [
      ['Choose “Generate from a brief”', 'You do not need your own video: a topic is enough.'],
      ['Describe the topic and wishes', 'For example “5 skincare mistakes”, and in the wishes “no jargon, ask to save the clip at the end”.'],
      ['Add your own materials if you have them', 'Photos and clips become screens. Empty screens get free stock footage or a live background.'],
      ['Add a voice', 'The Voiceover tab in the editor reads the text aloud and times the captions to it.'],
    ], 'Authors of the stock footage are listed under the finished clip.'],
    style: ['Style: captions, transitions, overlays', 'What every option does, with examples', [
      ['Word animation', 'Karaoke highlights the word being said. Typewriter types the text. “3D around the head” spins words in a ring.'],
      ['Hook and transitions', 'A big title or kinetic text holds the first seconds. Zoom blur, wipe and whip join the shots.'],
      ['Overlays', 'The progress bar, rolling emoji, author caption and final call to action switch on separately.'],
      ['Formats in one go', 'On the Output tab pick 9:16, 4:5, 1:1 and 16:9. The app makes a separate file for each.'],
    ], 'Pick an option and the preview jumps to the moment where you can see it.'],
    timeline: ['Timeline and voiceover', 'Cut, move, replace the voice', [
      ['Open the clip in the editor', '“My clips and editor” → “Edit”. The preview shows the exact frame that will be in the file.'],
      ['Cut and move', 'S splits at the playhead, ⌫ deletes, and clips drag with the mouse. Captions and stickers follow the edit.'],
      ['Fix the text', 'Click a caption on the track. Click a word to turn its accent on or off.'],
      ['Replace the voice', 'On the Voiceover tab pick a voice and choose “Replace audio” or “Over”.'],
    ], '⌘Z undoes any change. Everything saves by itself.'],
    help: ['If something does not work', 'System check, common errors, Mac and Windows', [
      ['Open “System”', 'The app shows what is ready and what is not: render browser, speech recognition, voiceover, disk space.'],
      ['Press “Repair”', 'It starts every part, downloads only what is broken and renders a 3-second test clip.'],
      ['The page does not see the app', 'Open TyneFarm and wait a few seconds. Safari does not let the page reach the app: use Chrome, Edge or Arc.'],
      ['The system blocks the app', 'Mac: install with the command from the farm page. Windows: in the SmartScreen window press “More info” → “Run anyway”.'],
    ], 'Still stuck? The app window has a “Copy report for support” button.'],
  },
  pl: {
    start: ['Pierwszy klip w 3 minuty', 'Instalacja → wideo → gotowy plik', [
      ['Zainstaluj aplikację', 'Na stronie farmy proszę kliknąć „Pobierz” dla Maca lub Windows i otworzyć TyneFarm. Resztę pobierze sama.'],
      ['Połącz panel', 'Przycisk „Połącz panel” otwiera aplikację i przekazuje jej Państwa plan. Wystarczy raz.'],
      ['Dodaj temat i wideo', 'Proszę wybrać „Przytnij gotowe wideo”, wpisać temat i upuścić plik. Trafia prosto do aplikacji, nie do internetu.'],
      ['Kliknij „Zrób klip”', 'Aplikacja wytnie pauzy, doda haczyk, napisy i naklejki. Plik czeka w folderze gotowych klipów.'],
    ], 'W demo można zrobić jeden klip do minuty.'],
    cut: ['Przytnij gotowe wideo', 'Pauzy, napisy, haczyk, zbliżenia', [
      ['Nagraj jednym ujęciem', 'Można mówić swobodnie, z pauzami i pomyłkami. Cisza zniknie sama, dźwięk się wyrówna.'],
      ['Wpisz haczyk albo zostaw puste pole', 'Do 10 słów na pierwsze sekundy. Puste pole oznacza, że haczyk napisze AI według tematu.'],
      ['Włącz zbliżenia kadru', 'Kadr przybliża się mniej więcej co 10 sekund, więc klip nie wygląda statycznie.'],
      ['Zacznij od szkicu', 'Opcja „Najpierw szkic” tworzy 540p w kilka sekund. Potem można poprawić tekst i zrobić wersję finalną.'],
    ], 'W Pro można dodać do 10 filmów naraz: każdy będzie osobnym klipem.'],
    script: ['Klip z briefu', 'Temat → tekst → ujęcia ze stocku', [
      ['Wybierz „Wygeneruj z briefu”', 'Własne wideo nie jest potrzebne: wystarczy temat.'],
      ['Opisz temat i życzenia', 'Na przykład „5 błędów w pielęgnacji skóry”, a w życzeniach „bez żargonu, na końcu prośba o zapisanie”.'],
      ['Dodaj własne materiały, jeśli są', 'Zdjęcia i klipy staną się ekranami. Puste ekrany wypełnią darmowe ujęcia lub żywe tło.'],
      ['Dodaj głos', 'Zakładka lektora w edytorze czyta tekst i dopasowuje do niego napisy.'],
    ], 'Autorzy ujęć stockowych są podani pod gotowym klipem.'],
    style: ['Styl: napisy, przejścia, nakładki', 'Co daje każda opcja, z przykładami', [
      ['Animacja słów', 'Karaoke podświetla wypowiadane słowo. Maszyna do pisania wpisuje tekst. „3D wokół głowy” obraca słowa w pierścieniu.'],
      ['Haczyk i przejścia', 'Duży tytuł lub tekst kinetyczny utrzymuje pierwsze sekundy. Zoom-blur, kurtyna i whip łączą ujęcia.'],
      ['Nakładki', 'Pasek postępu, jadące emoji, podpis autora i końcowe wezwanie włącza się osobno.'],
      ['Formaty za jednym razem', 'W części z formatami proszę zaznaczyć 9:16, 4:5, 1:1 i 16:9. Każdy będzie osobnym plikiem.'],
    ], 'Po wyborze opcji podgląd od razu pokazuje miejsce, w którym ją widać.'],
    timeline: ['Oś czasu i lektor', 'Cięcie, przesuwanie, zamiana głosu', [
      ['Otwórz klip w edytorze', '„Moje klipy i edytor” → edycja. Podgląd pokazuje dokładnie ten kadr, który będzie w pliku.'],
      ['Tnij i przesuwaj', 'S tnie pod kursorem, ⌫ usuwa, klipy przeciąga się myszą. Napisy i naklejki podążają za montażem.'],
      ['Popraw tekst', 'Proszę kliknąć napis na ścieżce. Kliknięcie słowa włącza lub wyłącza akcent.'],
      ['Zamień głos', 'W zakładce lektora proszę wybrać głos i tryb: zamiana dźwięku albo na wierzchu.'],
    ], '⌘Z cofa każdą zmianę. Wszystko zapisuje się samo.'],
    help: ['Gdy coś nie działa', 'Sprawdzenie systemu, typowe błędy, Mac i Windows', [
      ['Otwórz „System”', 'Aplikacja pokaże, co jest gotowe: przeglądarka do renderowania, rozpoznawanie mowy, lektor, miejsce na dysku.'],
      ['Kliknij naprawę', 'Aplikacja uruchomi każdą część, pobierze tylko to, co zepsute, i zrobi 3-sekundowy klip testowy.'],
      ['Strona nie widzi aplikacji', 'Proszę otworzyć TyneFarm i chwilę poczekać. Safari blokuje połączenie: lepiej użyć Chrome, Edge lub Arc.'],
      ['System blokuje uruchomienie', 'Mac: instalacja poleceniem ze strony farmy. Windows: w oknie SmartScreen „Więcej informacji” → „Uruchom mimo to”.'],
    ], 'Nie pomogło? W oknie aplikacji jest raport dla wsparcia.'],
  },
  de: {
    start: ['Der erste Clip in 3 Minuten', 'Installation → Video → fertige Datei', [
      ['App installieren', 'Klicken Sie auf der Farm-Seite auf „Herunterladen“ für Mac oder Windows und öffnen Sie TyneFarm. Den Rest lädt sie selbst.'],
      ['Kundenbereich verbinden', 'Der Knopf „Kundenbereich verbinden“ öffnet die App und übergibt Ihren Tarif. Das ist nur einmal nötig.'],
      ['Thema und Video angeben', 'Wählen Sie „Fertiges Video schneiden“, geben Sie das Thema ein und legen Sie die Datei ab. Sie geht direkt an die App, nicht ins Internet.'],
      ['„Clip erstellen“ klicken', 'Die App schneidet Pausen und fügt Aufhänger, Untertitel und Sticker hinzu. Die Datei liegt im Ordner mit fertigen Clips.'],
    ], 'In der Demo ist ein Clip bis zu einer Minute möglich.'],
    cut: ['Fertiges Video schneiden', 'Pausen, Untertitel, Aufhänger, Zooms', [
      ['In einem Take aufnehmen', 'Sprechen Sie, wie es passt, mit Pausen und Versprechern. Stille verschwindet von selbst, der Ton wird angeglichen.'],
      ['Aufhänger eingeben oder leer lassen', 'Bis zu 10 Wörter für die ersten Sekunden. Bleibt das Feld leer, schreibt ihn die KI nach Ihrem Thema.'],
      ['Bild-Zooms einschalten', 'Das Bild rückt etwa alle 10 Sekunden näher, so wirkt der Clip nie statisch.'],
      ['Mit einem Entwurf beginnen', '„Erst ein Entwurf“ erstellt 540p in wenigen Sekunden. Text korrigieren, dann das Finale erstellen.'],
    ], 'Mit Pro können Sie bis zu 10 Videos auf einmal ablegen: Jedes wird ein eigener Clip.'],
    script: ['Clip aus einem Briefing', 'Thema → Text → Stockmaterial', [
      ['„Aus einem Briefing generieren“ wählen', 'Ein eigenes Video ist nicht nötig: Ein Thema genügt.'],
      ['Thema und Wünsche beschreiben', 'Zum Beispiel „5 Fehler bei der Hautpflege“, und als Wunsch „kein Fachjargon, am Ende zum Speichern aufrufen“.'],
      ['Eigenes Material hinzufügen, falls vorhanden', 'Fotos und Clips werden zu Bildern. Leere Bilder füllt kostenloses Stockmaterial oder ein lebendiger Hintergrund.'],
      ['Stimme hinzufügen', 'Der Tab für die Sprachausgabe im Editor liest den Text vor und passt die Untertitel an.'],
    ], 'Die Urheber des Stockmaterials stehen unter dem fertigen Clip.'],
    style: ['Stil: Untertitel, Übergänge, Overlays', 'Was jede Option bewirkt, mit Beispielen', [
      ['Wortanimation', 'Karaoke hebt das gesprochene Wort hervor. Die Schreibmaschine tippt den Text. „3D um den Kopf“ dreht Wörter im Kreis.'],
      ['Aufhänger und Übergänge', 'Ein großer Titel oder kinetischer Text trägt die ersten Sekunden. Zoom-Blur, Wischer und Whip verbinden die Aufnahmen.'],
      ['Overlays', 'Fortschrittsbalken, rollendes Emoji, Autorenzeile und Schlussaufruf lassen sich einzeln einschalten.'],
      ['Formate auf einmal', 'Wählen Sie 9:16, 4:5, 1:1 und 16:9. Die App erstellt für jedes eine eigene Datei.'],
    ], 'Nach der Wahl einer Option springt die Vorschau an die Stelle, an der man sie sieht.'],
    timeline: ['Timeline und Sprachausgabe', 'Schneiden, verschieben, Stimme ersetzen', [
      ['Clip im Editor öffnen', '„Meine Clips und Editor“ → Bearbeiten. Die Vorschau zeigt genau das Bild, das in der Datei landet.'],
      ['Schneiden und verschieben', 'S teilt an der Abspielposition, ⌫ löscht, Clips lassen sich mit der Maus ziehen. Untertitel und Sticker folgen dem Schnitt.'],
      ['Text korrigieren', 'Klicken Sie auf einen Untertitel in der Spur. Ein Klick auf ein Wort schaltet den Akzent um.'],
      ['Stimme ersetzen', 'Wählen Sie im Tab für die Sprachausgabe eine Stimme und ob sie den Ton ersetzt oder darüber liegt.'],
    ], '⌘Z macht jede Änderung rückgängig. Alles wird automatisch gespeichert.'],
    help: ['Wenn etwas nicht funktioniert', 'Systemprüfung, typische Fehler, Mac und Windows', [
      ['„System“ öffnen', 'Die App zeigt, was bereit ist: Render-Browser, Spracherkennung, Sprachausgabe, Speicherplatz.'],
      ['Reparatur starten', 'Sie startet jedes Teil, lädt nur Defektes neu und erstellt einen Testclip von 3 Sekunden.'],
      ['Die Seite sieht die App nicht', 'Öffnen Sie TyneFarm und warten Sie einige Sekunden. Safari blockiert die Verbindung: Nutzen Sie Chrome, Edge oder Arc.'],
      ['Das System blockiert den Start', 'Mac: per Befehl von der Farm-Seite installieren. Windows: im SmartScreen-Fenster „Weitere Informationen“ → „Trotzdem ausführen“.'],
    ], 'Hilft das nicht? Im App-Fenster gibt es einen Bericht für den Support.'],
  },
  es: {
    start: ['Su primer clip en 3 minutos', 'Instalación → vídeo → archivo listo', [
      ['Instale la app', 'En la página de la granja pulse «Descargar» para Mac o Windows y abra TyneFarm. El resto lo descarga sola.'],
      ['Conecte el panel', 'El botón «Conectar el panel» abre la app y le pasa su plan. Solo se hace una vez.'],
      ['Añada tema y vídeo', 'Elija «Cortar un vídeo existente», escriba el tema y suelte el archivo. Va directo a la app, no a internet.'],
      ['Pulse «Hacer el clip»', 'La app corta las pausas y añade gancho, subtítulos y stickers. El archivo queda en la carpeta de clips listos.'],
    ], 'La demo permite un clip de hasta un minuto.'],
    cut: ['Cortar un vídeo existente', 'Pausas, subtítulos, gancho, zooms', [
      ['Grabe en una sola toma', 'Hable con naturalidad, con pausas y errores. El silencio desaparece solo y el sonido se iguala.'],
      ['Escriba un gancho o déjelo vacío', 'Hasta 10 palabras para los primeros segundos. Si lo deja vacío, la IA lo escribe según su tema.'],
      ['Active los zooms de encuadre', 'El encuadre se acerca cada 10 segundos más o menos y el clip no parece estático.'],
      ['Empiece con un borrador', '«Primero un borrador» crea 540p en unos segundos. Corrija el texto y haga después el final.'],
    ], 'Con Pro puede soltar hasta 10 vídeos a la vez: cada uno será un clip.'],
    script: ['Un clip a partir de un brief', 'Tema → texto → imágenes de stock', [
      ['Elija «Generar a partir de un brief»', 'No necesita un vídeo propio: basta con un tema.'],
      ['Describa el tema y las indicaciones', 'Por ejemplo «5 errores en el cuidado de la piel» y, como indicación, «sin jerga, al final pedir que lo guarden».'],
      ['Añada sus materiales si los tiene', 'Las fotos y los clips serán pantallas. Las vacías se llenan con stock gratuito o un fondo animado.'],
      ['Añada una voz', 'La pestaña de voz del editor lee el texto y ajusta los subtítulos.'],
    ], 'Los autores de las imágenes de stock aparecen bajo el clip terminado.'],
    style: ['Estilo: subtítulos, transiciones, capas', 'Qué hace cada opción, con ejemplos', [
      ['Animación de palabras', 'El karaoke resalta la palabra que suena. La máquina de escribir teclea el texto. «3D alrededor de la cabeza» gira las palabras en círculo.'],
      ['Gancho y transiciones', 'Un título grande o el texto cinético sostienen los primeros segundos. Zoom borroso, cortina y látigo unen los planos.'],
      ['Capas', 'La barra de progreso, el emoji rodante, la firma y la llamada final se activan por separado.'],
      ['Varios formatos a la vez', 'Marque 9:16, 4:5, 1:1 y 16:9. La app crea un archivo para cada uno.'],
    ], 'Al elegir una opción, la vista previa salta al momento en que se ve.'],
    timeline: ['Línea de tiempo y voz', 'Cortar, mover, cambiar la voz', [
      ['Abra el clip en el editor', '«Mis clips y editor» → editar. La vista previa muestra el mismo fotograma que tendrá el archivo.'],
      ['Corte y mueva', 'S divide en el cursor, ⌫ borra y los clips se arrastran con el ratón. Subtítulos y stickers siguen el montaje.'],
      ['Corrija el texto', 'Pulse un subtítulo en la pista. Un clic en una palabra activa o quita el acento.'],
      ['Cambie la voz', 'En la pestaña de voz elija una voz y si sustituye el sonido o va por encima.'],
    ], '⌘Z deshace cualquier cambio. Todo se guarda solo.'],
    help: ['Si algo no funciona', 'Comprobación del sistema, errores típicos, Mac y Windows', [
      ['Abra «Sistema»', 'La app muestra qué está listo: navegador de render, reconocimiento de voz, locución, espacio en disco.'],
      ['Pulse reparar', 'Arranca cada parte, descarga solo lo dañado y crea un clip de prueba de 3 segundos.'],
      ['La página no ve la app', 'Abra TyneFarm y espere unos segundos. Safari bloquea la conexión: use Chrome, Edge o Arc.'],
      ['El sistema bloquea la app', 'Mac: instálela con el comando de la página. Windows: en SmartScreen pulse «Más información» → «Ejecutar de todas formas».'],
    ], '¿No ayudó? La ventana de la app tiene un informe para soporte.'],
  },
  fr: {
    start: ['Votre premier clip en 3 minutes', 'Installation → vidéo → fichier prêt', [
      ['Installez l’application', 'Sur la page de la ferme, cliquez sur « Télécharger » pour Mac ou Windows et ouvrez TyneFarm. Elle télécharge le reste elle-même.'],
      ['Connectez l’espace client', 'Le bouton « Connecter l’espace client » ouvre l’application et lui transmet votre formule. Une seule fois suffit.'],
      ['Ajoutez un sujet et une vidéo', 'Choisissez « Couper une vidéo existante », saisissez le sujet et déposez le fichier. Il va droit à l’application, pas sur internet.'],
      ['Cliquez sur « Créer le clip »', 'L’application coupe les pauses, ajoute accroche, sous-titres et stickers. Le fichier est dans le dossier des clips prêts.'],
    ], 'La démo permet un clip d’une minute maximum.'],
    cut: ['Couper une vidéo existante', 'Pauses, sous-titres, accroche, zooms', [
      ['Filmez en une prise', 'Parlez librement, avec pauses et hésitations. Le silence disparaît seul et le son est égalisé.'],
      ['Écrivez une accroche ou laissez vide', 'Jusqu’à 10 mots pour les premières secondes. Si le champ est vide, l’IA l’écrit selon votre sujet.'],
      ['Activez les zooms du cadre', 'Le cadre se rapproche environ toutes les 10 secondes, le clip ne paraît jamais figé.'],
      ['Commencez par un brouillon', '« D’abord un brouillon » crée du 540p en quelques secondes. Corrigez le texte, puis faites la version finale.'],
    ], 'Avec Pro, déposez jusqu’à 10 vidéos à la fois : chacune devient un clip.'],
    script: ['Un clip à partir d’un brief', 'Sujet → texte → images de stock', [
      ['Choisissez « Générer à partir d’un brief »', 'Pas besoin de votre propre vidéo : un sujet suffit.'],
      ['Décrivez le sujet et vos souhaits', 'Par exemple « 5 erreurs de soin de la peau » et, en souhait, « sans jargon, inviter à enregistrer à la fin ».'],
      ['Ajoutez vos éléments si vous en avez', 'Photos et clips deviennent des écrans. Les écrans vides reçoivent des images gratuites ou un fond animé.'],
      ['Ajoutez une voix', 'L’onglet voix de l’éditeur lit le texte et cale les sous-titres dessus.'],
    ], 'Les auteurs des images de stock sont indiqués sous le clip terminé.'],
    style: ['Style : sous-titres, transitions, habillage', 'Ce que fait chaque option, avec des exemples', [
      ['Animation des mots', 'Le karaoké surligne le mot prononcé. La machine à écrire tape le texte. « 3D autour de la tête » fait tourner les mots en cercle.'],
      ['Accroche et transitions', 'Un grand titre ou un texte cinétique tient les premières secondes. Zoom flou, volet et whip relient les plans.'],
      ['Habillage', 'Barre de progression, emoji roulant, signature et appel final s’activent séparément.'],
      ['Plusieurs formats à la fois', 'Cochez 9:16, 4:5, 1:1 et 16:9. L’application crée un fichier pour chacun.'],
    ], 'Quand vous choisissez une option, l’aperçu va au moment où on la voit.'],
    timeline: ['Montage et voix', 'Couper, déplacer, remplacer la voix', [
      ['Ouvrez le clip dans l’éditeur', '« Mes clips et éditeur » → modifier. L’aperçu montre exactement l’image du fichier final.'],
      ['Coupez et déplacez', 'S coupe sous le curseur, ⌫ supprime, les clips se glissent à la souris. Sous-titres et stickers suivent le montage.'],
      ['Corrigez le texte', 'Cliquez sur un sous-titre de la piste. Un clic sur un mot active ou retire l’accent.'],
      ['Remplacez la voix', 'Dans l’onglet voix, choisissez une voix, puis remplacez le son ou posez-la par-dessus.'],
    ], '⌘Z annule toute modification. Tout s’enregistre seul.'],
    help: ['Si quelque chose ne marche pas', 'Vérification du système, erreurs courantes, Mac et Windows', [
      ['Ouvrez « Système »', 'L’application montre ce qui est prêt : navigateur de rendu, reconnaissance vocale, voix, espace disque.'],
      ['Lancez la réparation', 'Elle démarre chaque élément, retélécharge seulement ce qui est cassé et crée un clip test de 3 secondes.'],
      ['La page ne voit pas l’application', 'Ouvrez TyneFarm et patientez quelques secondes. Safari bloque la connexion : utilisez Chrome, Edge ou Arc.'],
      ['Le système bloque le lancement', 'Mac : installez avec la commande de la page. Windows : dans SmartScreen, « Informations complémentaires » → « Exécuter quand même ».'],
    ], 'Toujours bloqué ? La fenêtre de l’application propose un rapport pour le support.'],
  },
  pt: {
    start: ['O primeiro clip em 3 minutos', 'Instalação → vídeo → ficheiro pronto', [
      ['Instale a aplicação', 'Na página da quinta carregue em «Baixar» para Mac ou Windows e abra a TyneFarm. O resto ela descarrega sozinha.'],
      ['Ligue o painel', 'O botão «Ligar o painel» abre a aplicação e passa-lhe o seu plano. Só é preciso uma vez.'],
      ['Junte tema e vídeo', 'Escolha «Cortar um vídeo pronto», escreva o tema e largue o ficheiro. Vai direto para a aplicação, não para a internet.'],
      ['Carregue em «Fazer o clip»', 'A aplicação corta as pausas e junta gancho, legendas e stickers. O ficheiro fica na pasta dos clips prontos.'],
    ], 'A demo faz um clip de até um minuto.'],
    cut: ['Cortar um vídeo pronto', 'Pausas, legendas, gancho, zooms', [
      ['Grave de uma só vez', 'Fale à vontade, com pausas e enganos. O silêncio desaparece sozinho e o som fica nivelado.'],
      ['Escreva um gancho ou deixe vazio', 'Até 10 palavras para os primeiros segundos. Com o campo vazio, a IA escreve-o pelo seu tema.'],
      ['Ligue os zooms de enquadramento', 'O enquadramento aproxima-se a cada 10 segundos e o clip não parece parado.'],
      ['Comece por um rascunho', '«Primeiro um rascunho» cria 540p em segundos. Corrija o texto e só depois faça o final.'],
    ], 'Com o Pro pode largar até 10 vídeos de uma vez: cada um será um clip.'],
    script: ['Um clip a partir de um briefing', 'Tema → texto → imagens de stock', [
      ['Escolha «Gerar a partir de um briefing»', 'Não precisa de vídeo próprio: basta um tema.'],
      ['Descreva o tema e as indicações', 'Por exemplo «5 erros nos cuidados da pele» e, como indicação, «sem jargão, no fim pedir para guardar».'],
      ['Junte os seus materiais, se tiver', 'Fotos e clips tornam-se ecrãs. Os vazios recebem imagens gratuitas ou um fundo animado.'],
      ['Junte uma voz', 'O separador de voz do editor lê o texto e acerta as legendas.'],
    ], 'Os autores das imagens de stock aparecem por baixo do clip pronto.'],
    style: ['Estilo: legendas, transições, camadas', 'O que faz cada opção, com exemplos', [
      ['Animação das palavras', 'O karaoke destaca a palavra dita. A máquina de escrever digita o texto. «3D à volta da cabeça» roda as palavras em círculo.'],
      ['Gancho e transições', 'Um título grande ou texto cinético segura os primeiros segundos. Zoom desfocado, cortina e whip ligam os planos.'],
      ['Camadas', 'Barra de progresso, emoji a rolar, assinatura e apelo final ligam-se em separado.'],
      ['Vários formatos de uma vez', 'Marque 9:16, 4:5, 1:1 e 16:9. A aplicação cria um ficheiro para cada um.'],
    ], 'Ao escolher uma opção, a pré-visualização salta para o momento em que se vê.'],
    timeline: ['Linha de tempo e voz', 'Cortar, mover, trocar a voz', [
      ['Abra o clip no editor', '«Os meus clips e editor» → editar. A pré-visualização mostra exatamente o fotograma do ficheiro.'],
      ['Corte e mova', 'S divide no cursor, ⌫ apaga e os clips arrastam-se com o rato. Legendas e stickers seguem a montagem.'],
      ['Corrija o texto', 'Clique numa legenda da pista. Um clique numa palavra liga ou desliga o destaque.'],
      ['Troque a voz', 'No separador de voz escolha uma voz e se substitui o som ou fica por cima.'],
    ], '⌘Z desfaz qualquer alteração. Tudo se guarda sozinho.'],
    help: ['Se algo não funcionar', 'Verificação do sistema, erros comuns, Mac e Windows', [
      ['Abra «Sistema»', 'A aplicação mostra o que está pronto: navegador de renderização, reconhecimento de fala, voz, espaço em disco.'],
      ['Carregue em reparar', 'Arranca cada parte, descarrega só o que está avariado e cria um clip de teste de 3 segundos.'],
      ['A página não vê a aplicação', 'Abra a TyneFarm e espere uns segundos. O Safari bloqueia a ligação: use Chrome, Edge ou Arc.'],
      ['O sistema bloqueia o arranque', 'Mac: instale com o comando da página. Windows: no SmartScreen, «Mais informações» → «Executar mesmo assim».'],
    ], 'Não resultou? A janela da aplicação tem um relatório para o suporte.'],
  },
  hi: {
    start: ['3 मिनट में पहली क्लिप', 'इंस्टॉल → वीडियो → तैयार फ़ाइल', [
      ['ऐप इंस्टॉल करें', 'फ़ार्म पेज पर Mac या Windows के लिए “डाउनलोड” दबाएँ और TyneFarm खोलें। बाकी सब ऐप खुद डाउनलोड करता है।'],
      ['कैबिनेट कनेक्ट करें', '“कैबिनेट कनेक्ट करें” बटन ऐप खोलता है और आपका प्लान उसे देता है। यह एक ही बार करना है।'],
      ['विषय और वीडियो दें', '“तैयार वीडियो काटें” चुनें, विषय लिखें और फ़ाइल छोड़ें। वह सीधे ऐप में जाती है, इंटरनेट पर नहीं।'],
      ['“क्लिप बनाएँ” दबाएँ', 'ऐप पॉज़ काटता है और हुक, कैप्शन व स्टिकर जोड़ता है। फ़ाइल तैयार क्लिप वाले फ़ोल्डर में मिलती है।'],
    ], 'डेमो में एक मिनट तक की एक क्लिप बनती है।'],
    cut: ['तैयार वीडियो काटें', 'पॉज़, कैप्शन, हुक, ज़ूम', [
      ['एक ही टेक में रिकॉर्ड करें', 'आराम से बोलें, पॉज़ और गलतियाँ चलेंगी। चुप्पी अपने आप हटती है और आवाज़ बराबर होती है।'],
      ['हुक लिखें या खाली छोड़ें', 'पहले सेकंडों के लिए 10 शब्द तक। खाली रहने पर AI आपके विषय से हुक लिखता है।'],
      ['फ़्रेम ज़ूम चालू करें', 'फ़्रेम लगभग हर 10 सेकंड में पास आता है, इसलिए क्लिप ठहरी हुई नहीं लगती।'],
      ['ड्राफ़्ट से शुरू करें', '“पहले ड्राफ़्ट” कुछ सेकंड में 540p बनाता है। टेक्स्ट ठीक करें, फिर फ़ाइनल बनाएँ।'],
    ], 'Pro में एक साथ 10 वीडियो तक छोड़ सकते हैं: हर एक अलग क्लिप बनेगा।'],
    script: ['ब्रीफ़ से क्लिप', 'विषय → टेक्स्ट → स्टॉक फ़ुटेज', [
      ['“ब्रीफ़ से बनाएँ” चुनें', 'अपना वीडियो ज़रूरी नहीं: विषय काफ़ी है।'],
      ['विषय और इच्छाएँ लिखें', 'जैसे “स्किनकेयर की 5 गलतियाँ”, और इच्छाओं में “आसान भाषा, अंत में सेव करने को कहें”।'],
      ['अपनी सामग्री हो तो जोड़ें', 'फ़ोटो और क्लिप स्क्रीन बनते हैं। खाली स्क्रीन पर मुफ़्त स्टॉक फ़ुटेज या चलता बैकग्राउंड आता है।'],
      ['आवाज़ जोड़ें', 'एडिटर का वॉइसओवर टैब टेक्स्ट पढ़ता है और कैप्शन उसी के साथ मिलाता है।'],
    ], 'स्टॉक फ़ुटेज के लेखक तैयार क्लिप के नीचे दिखते हैं।'],
    style: ['स्टाइल: कैप्शन, ट्रांज़िशन, ओवरले', 'हर विकल्प क्या करता है, उदाहरण के साथ', [
      ['शब्दों का एनिमेशन', 'कराओके बोले जा रहे शब्द को हाइलाइट करता है। टाइपराइटर टेक्स्ट टाइप करता है। “सिर के चारों ओर 3D” शब्दों को घुमाता है।'],
      ['हुक और ट्रांज़िशन', 'बड़ा शीर्षक या काइनेटिक टेक्स्ट पहले सेकंड संभालता है। ज़ूम ब्लर, वाइप और व्हिप शॉट जोड़ते हैं।'],
      ['ओवरले', 'प्रोग्रेस बार, घूमता इमोजी, लेखक का नाम और अंतिम कॉल अलग-अलग चालू होते हैं।'],
      ['एक बार में कई फ़ॉर्मैट', '9:16, 4:5, 1:1 और 16:9 चुनें। ऐप हर एक की अलग फ़ाइल बनाता है।'],
    ], 'विकल्प चुनते ही प्रीव्यू वही जगह दिखाता है जहाँ वह नज़र आता है।'],
    timeline: ['टाइमलाइन और वॉइसओवर', 'काटें, खिसकाएँ, आवाज़ बदलें', [
      ['क्लिप एडिटर में खोलें', '“मेरी क्लिप और एडिटर” → एडिट। प्रीव्यू वही फ़्रेम दिखाता है जो फ़ाइल में होगा।'],
      ['काटें और खिसकाएँ', 'S प्लेहेड पर काटता है, ⌫ हटाता है, क्लिप माउस से खिसकती हैं। कैप्शन और स्टिकर साथ चलते हैं।'],
      ['टेक्स्ट ठीक करें', 'ट्रैक पर कैप्शन क्लिक करें। शब्द पर क्लिक से एक्सेंट चालू या बंद होता है।'],
      ['आवाज़ बदलें', 'वॉइसओवर टैब में आवाज़ चुनें और तय करें कि वह ऑडियो बदले या ऊपर चले।'],
    ], '⌘Z हर बदलाव वापस लेता है। सब कुछ अपने आप सेव होता है।'],
    help: ['अगर कुछ काम न करे', 'सिस्टम जाँच, आम गलतियाँ, Mac और Windows', [
      ['“सिस्टम” खोलें', 'ऐप दिखाता है क्या तैयार है: रेंडर ब्राउज़र, आवाज़ की पहचान, वॉइसओवर, डिस्क की जगह।'],
      ['ठीक करने वाला बटन दबाएँ', 'ऐप हर हिस्सा चलाकर देखता है, सिर्फ़ खराब हिस्सा फिर डाउनलोड करता है और 3 सेकंड की टेस्ट क्लिप बनाता है।'],
      ['पेज को ऐप नहीं दिखता', 'TyneFarm खोलें और कुछ सेकंड रुकें। Safari कनेक्शन रोकता है: Chrome, Edge या Arc लें।'],
      ['सिस्टम ऐप रोकता है', 'Mac: पेज वाली कमांड से इंस्टॉल करें। Windows: SmartScreen में “More info” → “Run anyway” दबाएँ।'],
    ], 'फिर भी दिक्कत? ऐप की विंडो में सपोर्ट रिपोर्ट है।'],
  },
}

/** Гайды на нужном языке: [{ id, title, sub, steps: [{ title, text }], tip }] */
export function guides(lang) {
  const g = G[lang] || G.en
  return GUIDE_IDS.map((id) => {
    const [title, sub, steps, tip] = g[id]
    return { id, title, sub, steps: steps.map(([a, b]) => ({ title: a, text: b })), tip }
  })
}
