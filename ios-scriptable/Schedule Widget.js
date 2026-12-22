// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: calendar-alt;
// Schedule Widget for iPhone: https://github.com/mirast03/schedule-widget
// Generated from ios-scriptable/src by `npm run build:scriptable`. Edit the sources, not this file.
// src/core/types.ts
var LANGS = [
	"en",
	"kk",
	"ru"
];
// src/core/bytes.ts
var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function utf8Encode(text) {
	const out = [];
	for (const ch of text) {
		const c = ch.codePointAt(0);
		if (c < 128) out.push(c);
		else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
		else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
		else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
	}
	return out;
}
/** Throws on bytes that are not valid UTF-8. */
function utf8Decode(bytes) {
	let out = "";
	for (let i = 0; i < bytes.length;) {
		const b = bytes[i];
		const need = b < 128 ? 0 : b >= 194 && b < 224 ? 1 : b >= 224 && b < 240 ? 2 : b >= 240 && b < 245 ? 3 : -1;
		if (need < 0 || i + need >= bytes.length) throw new Error("bad utf-8");
		let c = need === 0 ? b : b & 63 >> need;
		for (let k = 1; k <= need; k++) {
			const n = bytes[i + k];
			if ((n & 192) !== 128) throw new Error("bad utf-8");
			c = c << 6 | n & 63;
		}
		if (need === 2 && c < 2048 || need === 3 && (c < 65536 || c > 1114111) || c >= 55296 && c <= 57343) throw new Error("bad utf-8");
		out += String.fromCodePoint(c);
		i += need + 1;
	}
	return out;
}
/** base64url without padding. */
function toBase64url(bytes) {
	let out = "";
	for (let i = 0; i < bytes.length; i += 3) {
		const n = bytes[i] << 16 | (bytes[i + 1] ?? 0) << 8 | (bytes[i + 2] ?? 0);
		out += ALPHABET[n >> 18 & 63] + ALPHABET[n >> 12 & 63];
		if (i + 1 < bytes.length) out += ALPHABET[n >> 6 & 63];
		if (i + 2 < bytes.length) out += ALPHABET[n & 63];
	}
	return out;
}
/** Accepts base64url or standard base64, with or without padding. Throws on other characters. */
function fromBase64url(text) {
	const clean = text.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
	if (clean.length % 4 === 1) throw new Error("bad base64");
	const out = [];
	let buffer = 0;
	let bits = 0;
	for (const ch of clean) {
		const v = ALPHABET.indexOf(ch);
		if (v < 0) throw new Error("bad base64");
		buffer = buffer << 6 | v;
		bits += 6;
		if (bits >= 8) {
			bits -= 8;
			out.push(buffer >> bits & 255);
		}
	}
	return out;
}
// src/core/code.ts
var CODE_PREFIX = "SW1.";
var ImportError = class extends Error {
	kind;
	constructor(kind, detail = "") {
		super(detail || kind);
		this.kind = kind;
	}
};
function encodeCode(s) {
	return CODE_PREFIX + toBase64url(utf8Encode(JSON.stringify(s)));
}
/** Accepts a schedule code, a link that contains `code=...`, or JSON text. */
function decodeInput(text) {
	let input = text.trim();
	if (!input) throw new ImportError("empty");
	const fromLink = input.match(/[?&#]code=([^&#\s]+)/);
	if (fromLink) input = decodeURIComponent(fromLink[1]);
	if (input.startsWith("SW1.")) try {
		input = utf8Decode(fromBase64url(input.slice(4).replace(/\s/g, "")));
	} catch {
		throw new ImportError("invalid", "broken code");
	}
	let data;
	try {
		data = JSON.parse(input);
	} catch {
		throw new ImportError("notSchedule");
	}
	return parseSchedule(data);
}
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isStr = (v) => typeof v === "string";
var TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
var DATE = /^\d{4}-\d{2}-\d{2}$/;
var COLOR = /^#[0-9A-Fa-f]{6}$/;
/** Checks an object read from JSON. Unknown fields are kept so newer files survive a round trip. */
function parseSchedule(data) {
	if (!isObj(data) || data.format !== "schedule-widget") throw new ImportError("notSchedule");
	if (typeof data.version !== "number" || data.version > 1) throw new ImportError("newerVersion");
	if (!Array.isArray(data.subjects) || !Array.isArray(data.lessons)) throw new ImportError("invalid", "no subjects or lessons");
	const subjects = data.subjects.map((x, i) => {
		if (!isObj(x) || !isStr(x.id) || !x.id || !isStr(x.name) || !isStr(x.color) || !COLOR.test(x.color)) throw new ImportError("invalid", `subject #${i + 1}`);
		return x;
	});
	const ids = new Set(subjects.map((x) => x.id));
	const lessons = data.lessons.map((x, i) => {
		const bad = () => new ImportError("invalid", `lesson #${i + 1}`);
		if (!isObj(x) || !isStr(x.id) || !isStr(x.subjectId) || !ids.has(x.subjectId)) throw bad();
		if (!isStr(x.start) || !TIME.test(x.start)) throw bad();
		if (typeof x.duration !== "number" || !Number.isInteger(x.duration) || x.duration < 1 || x.duration > 1440) throw bad();
		if (x.room !== void 0 && !isStr(x.room)) throw bad();
		if (x.repeat === "weekly") {
			if (typeof x.weekday !== "number" || !Number.isInteger(x.weekday) || x.weekday < 1 || x.weekday > 7) throw bad();
		} else if (x.repeat === "once") {
			if (!isStr(x.date) || !DATE.test(x.date)) throw bad();
		} else throw bad();
		return {
			...x,
			room: x.room ?? ""
		};
	});
	const lang = LANGS.includes(data.lang) ? data.lang : void 0;
	return {
		...data,
		format: "schedule-widget",
		version: 1,
		updatedAt: isStr(data.updatedAt) ? data.updatedAt : (/* @__PURE__ */ new Date()).toISOString(),
		lang,
		subjects,
		lessons
	};
}
// src/core/time.ts
var pad = (n) => String(n).padStart(2, "0");
/** "09:05" -> 545 */
function toMinutes(hhmm) {
	const [h, m] = hhmm.split(":").map(Number);
	return h * 60 + m;
}
/** 545 -> "9:05" (the displayed form). Minutes past midnight wrap around. */
function formatTime(minutes) {
	const m = (minutes % 1440 + 1440) % 1440;
	return `${Math.floor(m / 60)}:${pad(m % 60)}`;
}
/** Local date of `d` as "YYYY-MM-DD". */
function dateKey(d) {
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** "YYYY-MM-DD" -> local midnight of that day. */
function parseDateKey(key) {
	const [y, m, d] = key.split("-").map(Number);
	return new Date(y, m - 1, d);
}
function addDays(d, days) {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}
function isoWeekday(d) {
	return (d.getDay() + 6) % 7 + 1;
}
/** Local moment `minutes` after midnight of the day `key`. */
function momentOf(key, minutes) {
	const [y, m, d] = key.split("-").map(Number);
	return new Date(y, m - 1, d, 0, minutes);
}
/** Whole days from `a` to `b`, by calendar date. */
function daysBetween(a, b) {
	return Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
}
function ymd(key) {
	const [y, m, d] = key.split("-").map(Number);
	return [
		y,
		m - 1,
		d
	];
}
// src/core/schedule.ts
var UNKNOWN_SUBJECT = {
	id: "",
	name: "?",
	color: "#8E8E93"
};
function subjectOf(s, id) {
	return s.subjects.find((x) => x.id === id) ?? UNKNOWN_SUBJECT;
}
function occurs(lesson, date) {
	return lesson.repeat === "weekly" ? lesson.weekday === isoWeekday(parseDateKey(date)) : lesson.date === date;
}
/** All classes on `date`, sorted by start time. */
function lessonsOn(s, date) {
	return s.lessons.filter((l) => occurs(l, date)).map((l) => {
		const startMin = toMinutes(l.start);
		return {
			lesson: l,
			subject: subjectOf(s, l.subjectId),
			date,
			startMin,
			endMin: startMin + l.duration
		};
	}).sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
}
/** Everything a widget shows at the moment `now`. Start is inclusive, end is exclusive. */
function widgetState(s, now) {
	const date = dateKey(now);
	const t = now.getTime();
	const today = lessonsOn(s, date);
	const current = today.find((o) => momentOf(date, o.startMin).getTime() <= t && t < momentOf(date, o.endMin).getTime());
	let next = today.find((o) => momentOf(date, o.startMin).getTime() > t);
	let nextDaysAhead = 0;
	if (!next) {
		const hasWeekly = s.lessons.some((l) => l.repeat === "weekly");
		const lastOnce = s.lessons.reduce((max, l) => l.repeat === "once" && l.date > max ? l.date : max, date);
		const limit = Math.max(hasWeekly ? 7 : 0, daysBetween(date, lastOnce));
		for (let i = 1; i <= limit && !next; i++) {
			next = lessonsOn(s, dateKey(addDays(parseDateKey(date), i)))[0];
			nextDaysAhead = i;
		}
	}
	return {
		date,
		today,
		current,
		next,
		nextDaysAhead: next ? nextDaysAhead : 0
	};
}
// src/i18n.ts
var dicts = {
	en: {
		now: "NOW",
		left: "left",
		untilStart: "until start",
		firstClass: "FIRST CLASS",
		nextClass: "NEXT CLASS",
		next: "Next",
		inTime: "in {t}",
		noClassesToday: "No classes today 🎉",
		doneForToday: "Done for today 🎉",
		nextOn: "Next: {day}, {time}",
		tomorrow: "tomorrow",
		yesterday: "yesterday",
		prevDay: "Previous day",
		nextDay: "Next day",
		emptyTitle: "No schedule yet",
		emptyHint: "Tap ⚙ to add your classes",
		addSchedule: "Add schedule",
		settings: "Settings",
		title: "Schedule",
		back: "Back",
		today: "Today",
		prevMonth: "Previous month",
		nextMonth: "Next month",
		everyHint: "Classes of this day repeat every week",
		noClassesDay: "No classes on this day",
		addClass: "Add class",
		copyDay: "Copy day",
		onlyDate: "only {date}",
		overlapsWith: "Overlaps with {name} {time}",
		newClass: "New class",
		editClass: "Edit class",
		subject: "Subject",
		subjectPlaceholder: "e.g. Calculus",
		color: "Color",
		customColor: "Custom color",
		colorShared: "Every “{name}” class has this color",
		start: "Start",
		duration: "Duration, min",
		ends: "Ends at {time}",
		room: "Room",
		roomPlaceholder: "e.g. A-204",
		repeatsWeekly: "Repeats: {every}",
		onlyOn: "Only on {date}",
		afterMidnight: "The class must end before midnight",
		save: "Save",
		cancel: "Cancel",
		delete: "Delete",
		deleteClassQ: "Delete this class?",
		deleteWeeklyNote: "It repeats every week and will be removed from all weeks.",
		weeklyOffTitle: "Keep these classes only on {date}?",
		weeklyOffText: "They will disappear from other weeks.",
		weeklyOffOk: "Only this date",
		copyTitle: "Copy {day} to…",
		copyPick: "Pick a day",
		copyHasClasses: "That day already has classes: {n}.",
		copyAdd: "Add to them",
		copyReplace: "Replace them",
		copyDo: "Copy",
		copied: "Copied to {date}",
		copyNothing: "These classes already repeat on that day.",
		subjects: "Subjects",
		noSubjects: "Subjects appear here when you add classes",
		deleteSubjectQ: "Delete “{name}”?",
		deleteSubjectText: "Its classes will be deleted too: {n}.",
		language: "Language",
		data: "Backup & transfer",
		dataHint: "Your schedule is stored only on this device. Save a file or copy the code to move it to another device.",
		exportFile: "Save file",
		copyCode: "Copy code",
		codeCopied: "Code copied",
		copyFailed: "Could not copy. Select the code and copy it by hand:",
		import: "Import",
		importTitle: "Import a schedule",
		importPaste: "Paste a schedule code or JSON",
		chooseFile: "Choose file",
		importReplaceQ: "Replace your schedule with the imported one?",
		importSummary: "Subjects: {subjects}, classes: {classes}.",
		imported: "Schedule imported",
		errEmpty: "Paste a code or choose a file",
		errNotSchedule: "This is not a schedule file or code",
		errNewerVersion: "This schedule was made by a newer version. Update the app.",
		errInvalid: "The schedule is damaged ({detail})",
		loadExample: "Load example",
		loadExampleQ: "Replace your schedule with an example?",
		clearAll: "Delete everything",
		clearAllQ: "Delete all subjects and classes?",
		clearAllText: "Save a file first if you may need it later.",
		widgets: "Widgets",
		sendToMac: "Send to Mac widget",
		sendToMacHint: "Opens the Schedule Widget app on this Mac and updates its widget. Send again after every change.",
		howToInstall: "How to install the Mac widget",
		iphoneStep1: "1. Install the free Scriptable app.",
		openAppStore: "Open the App Store",
		iphoneStep2: "2. Copy the widget script. In Scriptable tap +, paste it, and rename the script to “Schedule Widget”.",
		copyScript: "Copy widget script",
		scriptCopied: "Script copied",
		scriptCopyFailed: "Could not copy. Select the script below and copy it by hand:",
		iphoneStep3: "3. Send your schedule to the widget. Send again after every change.",
		sendToIphone: "Send to iPhone widget",
		iphoneStep4: "4. Touch and hold the Home Screen → + → Scriptable → Add Widget. Tap the new widget and choose “Schedule Widget” as the Script.",
		stepByStep: "Step-by-step guide",
		fromWidget: "Schedule loaded from the widget",
		keptNewer: "This editor has newer changes than the widget. Send them to the widget.",
		notSent: "The widget does not have your latest changes yet.",
		deleted: "Deleted",
		nameTaken: "Another subject already has this name",
		changeColor: "Change color",
		ok: "OK"
	},
	kk: {
		now: "ҚАЗІР",
		left: "қалды",
		untilStart: "басталуына",
		firstClass: "АЛҒАШҚЫ САБАҚ",
		nextClass: "КЕЛЕСІ САБАҚ",
		next: "Келесі",
		inTime: "{t} кейін",
		noClassesToday: "Бүгін сабақ жоқ 🎉",
		doneForToday: "Бүгінгі сабақтар бітті 🎉",
		nextOn: "Келесі: {day}, {time}",
		tomorrow: "ертең",
		yesterday: "кеше",
		prevDay: "Алдыңғы күн",
		nextDay: "Келесі күн",
		emptyTitle: "Кесте әлі жоқ",
		emptyHint: "Сабақтарды қосу үшін ⚙ басыңыз",
		addSchedule: "Кесте қосу",
		settings: "Баптаулар",
		title: "Кесте",
		back: "Артқа",
		today: "Бүгін",
		prevMonth: "Алдыңғы ай",
		nextMonth: "Келесі ай",
		everyHint: "Осы күннің сабақтары әр апта қайталанады",
		noClassesDay: "Бұл күні сабақ жоқ",
		addClass: "Сабақ қосу",
		copyDay: "Күнді көшіру",
		onlyDate: "тек {date}",
		overlapsWith: "{name} {time} сабағымен қабаттасады",
		newClass: "Жаңа сабақ",
		editClass: "Сабақты өзгерту",
		subject: "Пән",
		subjectPlaceholder: "мысалы, Математика",
		color: "Түсі",
		customColor: "Өз түсі",
		colorShared: "Бұл түс барлық «{name}» сабақтарында",
		start: "Басталуы",
		duration: "Ұзақтығы, мин",
		ends: "Аяқталуы: {time}",
		room: "Аудитория",
		roomPlaceholder: "мысалы, 204",
		repeatsWeekly: "Қайталау: {every}",
		onlyOn: "Тек {date}",
		afterMidnight: "Сабақ түн ортасына дейін аяқталуы керек",
		save: "Сақтау",
		cancel: "Болдырмау",
		delete: "Жою",
		deleteClassQ: "Бұл сабақты жою керек пе?",
		deleteWeeklyNote: "Ол әр апта қайталанады және барлық апталардан жойылады.",
		weeklyOffTitle: "Бұл сабақтарды тек {date} күніне қалдыру керек пе?",
		weeklyOffText: "Басқа апталардан олар жоғалады.",
		weeklyOffOk: "Тек осы күн",
		copyTitle: "{day} күнін көшіру…",
		copyPick: "Күнді таңдаңыз",
		copyHasClasses: "Ол күні сабақтар бар: {n}.",
		copyAdd: "Оларға қосу",
		copyReplace: "Оларды ауыстыру",
		copyDo: "Көшіру",
		copied: "{date} күніне көшірілді",
		copyNothing: "Бұл сабақтар ол күні қайталанып тұр.",
		subjects: "Пәндер",
		noSubjects: "Сабақ қосқанда пәндер осында шығады",
		deleteSubjectQ: "«{name}» пәнін жою керек пе?",
		deleteSubjectText: "Оның сабақтары да жойылады: {n}.",
		language: "Тіл",
		data: "Сақтық көшірме және тасымалдау",
		dataHint: "Кесте тек осы құрылғыда сақталады. Басқа құрылғыға көшіру үшін файлды сақтаңыз немесе кодты көшіріңіз.",
		exportFile: "Файлды сақтау",
		copyCode: "Кодты көшіру",
		codeCopied: "Код көшірілді",
		copyFailed: "Көшіру мүмкін болмады. Кодты белгілеп, қолмен көшіріңіз:",
		import: "Импорттау",
		importTitle: "Кестені импорттау",
		importPaste: "Кесте кодын немесе JSON қойыңыз",
		chooseFile: "Файлды таңдау",
		importReplaceQ: "Кестеңізді импортталғанмен ауыстыру керек пе?",
		importSummary: "Пәндер: {subjects}, сабақтар: {classes}.",
		imported: "Кесте импортталды",
		errEmpty: "Кодты қойыңыз немесе файлды таңдаңыз",
		errNotSchedule: "Бұл кесте файлы немесе коды емес",
		errNewerVersion: "Кесте жаңарақ нұсқада жасалған. Қолданбаны жаңартыңыз.",
		errInvalid: "Кесте бүлінген ({detail})",
		loadExample: "Мысалды жүктеу",
		loadExampleQ: "Кестеңізді мысалмен ауыстыру керек пе?",
		clearAll: "Барлығын жою",
		clearAllQ: "Барлық пәндер мен сабақтарды жою керек пе?",
		clearAllText: "Кейін қажет болуы мүмкін болса, алдымен файлды сақтаңыз.",
		widgets: "Виджеттер",
		sendToMac: "Mac виджетіне жіберу",
		sendToMacHint: "Осы Mac-тағы Schedule Widget қолданбасын ашып, виджетті жаңартады. Әр өзгерістен кейін қайта жіберіңіз.",
		howToInstall: "Mac виджетін қалай орнату",
		iphoneStep1: "1. Тегін Scriptable қолданбасын орнатыңыз.",
		openAppStore: "App Store ашу",
		iphoneStep2: "2. Виджет скриптін көшіріңіз. Scriptable-да + басып, қойыңыз және скриптің атын «Schedule Widget» деп өзгертіңіз.",
		copyScript: "Виджет скриптін көшіру",
		scriptCopied: "Скрипт көшірілді",
		scriptCopyFailed: "Көшіру мүмкін болмады. Төмендегі скриптті белгілеп, қолмен көшіріңіз:",
		iphoneStep3: "3. Кестені виджетке жіберіңіз. Әр өзгерістен кейін қайта жіберіңіз.",
		sendToIphone: "iPhone виджетіне жіберу",
		iphoneStep4: "4. «Басты экранды» басып тұрыңыз → + → Scriptable → «Виджет қосу». Жаңа виджетті басып, Script ретінде «Schedule Widget» таңдаңыз.",
		stepByStep: "Толық нұсқаулық",
		fromWidget: "Кесте виджеттен жүктелді",
		keptNewer: "Редактордағы өзгерістер виджеттегіден жаңа. Оларды виджетке жіберіңіз.",
		notSent: "Виджетте соңғы өзгерістеріңіз әлі жоқ.",
		deleted: "Жойылды",
		nameTaken: "Мұндай атаумен пән бар",
		changeColor: "Түсін өзгерту",
		ok: "OK"
	},
	ru: {
		now: "СЕЙЧАС",
		left: "осталось",
		untilStart: "до начала",
		firstClass: "ПЕРВАЯ ПАРА",
		nextClass: "СЛЕДУЮЩАЯ ПАРА",
		next: "Далее",
		inTime: "через {t}",
		noClassesToday: "Сегодня пар нет 🎉",
		doneForToday: "На сегодня всё 🎉",
		nextOn: "Дальше: {day}, {time}",
		tomorrow: "завтра",
		yesterday: "вчера",
		prevDay: "Предыдущий день",
		nextDay: "Следующий день",
		emptyTitle: "Расписания пока нет",
		emptyHint: "Нажмите ⚙, чтобы добавить пары",
		addSchedule: "Добавить расписание",
		settings: "Настройки",
		title: "Расписание",
		back: "Назад",
		today: "Сегодня",
		prevMonth: "Предыдущий месяц",
		nextMonth: "Следующий месяц",
		everyHint: "Пары этого дня повторяются каждую неделю",
		noClassesDay: "В этот день пар нет",
		addClass: "Добавить пару",
		copyDay: "Скопировать день",
		onlyDate: "только {date}",
		overlapsWith: "Пересекается с {name} {time}",
		newClass: "Новая пара",
		editClass: "Изменить пару",
		subject: "Предмет",
		subjectPlaceholder: "например, Математика",
		color: "Цвет",
		customColor: "Свой цвет",
		colorShared: "Этот цвет у всех пар «{name}»",
		start: "Начало",
		duration: "Длительность, мин",
		ends: "Закончится в {time}",
		room: "Кабинет",
		roomPlaceholder: "например, 204",
		repeatsWeekly: "Повтор: {every}",
		onlyOn: "Только {date}",
		afterMidnight: "Пара должна закончиться до полуночи",
		save: "Сохранить",
		cancel: "Отмена",
		delete: "Удалить",
		deleteClassQ: "Удалить эту пару?",
		deleteWeeklyNote: "Она повторяется каждую неделю и удалится из всех недель.",
		weeklyOffTitle: "Оставить эти пары только на {date}?",
		weeklyOffText: "Из других недель они пропадут.",
		weeklyOffOk: "Только эта дата",
		copyTitle: "Скопировать {day} на…",
		copyPick: "Выберите день",
		copyHasClasses: "В этот день уже есть пары: {n}.",
		copyAdd: "Добавить к ним",
		copyReplace: "Заменить их",
		copyDo: "Скопировать",
		copied: "Скопировано на {date}",
		copyNothing: "Эти пары уже повторяются в тот день.",
		subjects: "Предметы",
		noSubjects: "Предметы появятся, когда вы добавите пары",
		deleteSubjectQ: "Удалить «{name}»?",
		deleteSubjectText: "Его пары тоже удалятся: {n}.",
		language: "Язык",
		data: "Копия и перенос",
		dataHint: "Расписание хранится только на этом устройстве. Чтобы перенести его, сохраните файл или скопируйте код.",
		exportFile: "Сохранить файл",
		copyCode: "Скопировать код",
		codeCopied: "Код скопирован",
		copyFailed: "Не удалось скопировать. Выделите код и скопируйте вручную:",
		import: "Импорт",
		importTitle: "Импорт расписания",
		importPaste: "Вставьте код расписания или JSON",
		chooseFile: "Выбрать файл",
		importReplaceQ: "Заменить ваше расписание импортированным?",
		importSummary: "Предметов: {subjects}, пар: {classes}.",
		imported: "Расписание импортировано",
		errEmpty: "Вставьте код или выберите файл",
		errNotSchedule: "Это не файл и не код расписания",
		errNewerVersion: "Расписание создано более новой версией. Обновите приложение.",
		errInvalid: "Расписание повреждено ({detail})",
		loadExample: "Загрузить пример",
		loadExampleQ: "Заменить ваше расписание примером?",
		clearAll: "Удалить всё",
		clearAllQ: "Удалить все предметы и пары?",
		clearAllText: "Если может пригодиться, сначала сохраните файл.",
		widgets: "Виджеты",
		sendToMac: "Отправить в виджет Mac",
		sendToMacHint: "Откроет приложение Schedule Widget на этом Mac и обновит виджет. Отправляйте после каждого изменения.",
		howToInstall: "Как установить виджет для Mac",
		iphoneStep1: "1. Установите бесплатное приложение Scriptable.",
		openAppStore: "Открыть App Store",
		iphoneStep2: "2. Скопируйте скрипт виджета. В Scriptable нажмите +, вставьте его и переименуйте скрипт в «Schedule Widget».",
		copyScript: "Скопировать скрипт виджета",
		scriptCopied: "Скрипт скопирован",
		scriptCopyFailed: "Не удалось скопировать. Выделите скрипт ниже и скопируйте вручную:",
		iphoneStep3: "3. Отправьте расписание в виджет. Отправляйте после каждого изменения.",
		sendToIphone: "Отправить в виджет iPhone",
		iphoneStep4: "4. Удерживайте палец на экране «Домой» → + → Scriptable → «Добавить виджет». Нажмите на новый виджет и выберите Script «Schedule Widget».",
		stepByStep: "Подробная инструкция",
		fromWidget: "Расписание загружено из виджета",
		keptNewer: "В редакторе изменения новее, чем в виджете. Отправьте их в виджет.",
		notSent: "В виджете ещё нет ваших последних изменений.",
		deleted: "Удалено",
		nameTaken: "Предмет с таким названием уже есть",
		changeColor: "Изменить цвет",
		ok: "OK"
	}
};
/** "Every Monday" for each ISO weekday (index 1..7). Russian needs the right gender for each day. */
var EVERY = {
	en: [
		"",
		"Every Monday",
		"Every Tuesday",
		"Every Wednesday",
		"Every Thursday",
		"Every Friday",
		"Every Saturday",
		"Every Sunday"
	],
	ru: [
		"",
		"Каждый понедельник",
		"Каждый вторник",
		"Каждую среду",
		"Каждый четверг",
		"Каждую пятницу",
		"Каждую субботу",
		"Каждое воскресенье"
	],
	kk: [
		"",
		"Әр дүйсенбі",
		"Әр сейсенбі",
		"Әр сәрсенбі",
		"Әр бейсенбі",
		"Әр жұма",
		"Әр сенбі",
		"Әр жексенбі"
	]
};
var LOCALES = {
	en: "en-US",
	kk: "kk-KZ",
	ru: "ru-RU"
};
var UNITS = {
	en: {
		d: "d",
		h: "h",
		m: "m"
	},
	ru: {
		d: " д",
		h: " ч",
		m: " мин"
	},
	kk: {
		d: " күн",
		h: " сағ",
		m: " мин"
	}
};
var KK_MONTHS = [
	"қаңтар",
	"ақпан",
	"наурыз",
	"сәуір",
	"мамыр",
	"маусым",
	"шілде",
	"тамыз",
	"қыркүйек",
	"қазан",
	"қараша",
	"желтоқсан"
];
var KK_MONTHS_SHORT = [
	"қаң.",
	"ақп.",
	"нау.",
	"сәу.",
	"мам.",
	"мау.",
	"шіл.",
	"там.",
	"қыр.",
	"қаз.",
	"қар.",
	"жел."
];
var KK_WEEKDAYS = [
	"жексенбі",
	"дүйсенбі",
	"сейсенбі",
	"сәрсенбі",
	"бейсенбі",
	"жұма",
	"сенбі"
];
var KK_WEEKDAYS_SHORT = [
	"Жс",
	"Дс",
	"Сс",
	"Ср",
	"Бс",
	"Жм",
	"Сб"
];
var cap = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
var RU_CLASSES = {
	one: "пара",
	few: "пары",
	many: "пар",
	other: "пары"
};
var ruPlural = new Intl.PluralRules("ru-RU");
function makeI18n(lang) {
	const dict = dicts[lang];
	const loc = LOCALES[lang];
	const f = (o) => new Intl.DateTimeFormat(loc, o);
	const dayF = f({
		weekday: "long",
		month: "long",
		day: "numeric"
	});
	const widgetF = f({
		weekday: "long",
		month: "short",
		day: "numeric"
	});
	const shortF = f({
		month: "short",
		day: "numeric"
	});
	const wdShortF = f({ weekday: "short" });
	const wdLongF = f({ weekday: "long" });
	const monthF = f({ month: "long" });
	const u = UNITS[lang];
	const kk = lang === "kk";
	return {
		lang,
		t: (key, vars) => dict[key].replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? `{${k}}`)),
		every: (wd) => EVERY[lang][wd],
		dayTitle: (d) => kk ? `${d.getDate()} ${KK_MONTHS[d.getMonth()]}, ${KK_WEEKDAYS[d.getDay()]}` : cap(dayF.format(d)),
		widgetDate: (d) => kk ? `${cap(KK_WEEKDAYS[d.getDay()])}, ${d.getDate()} ${KK_MONTHS_SHORT[d.getMonth()]}` : cap(widgetF.format(d)),
		clock: (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
		shortDate: (d) => kk ? `${d.getDate()} ${KK_MONTHS_SHORT[d.getMonth()]}` : shortF.format(d),
		weekdayShort: (d) => kk ? KK_WEEKDAYS_SHORT[d.getDay()] : cap(wdShortF.format(d).replace(".", "")),
		weekdayLong: (d) => kk ? KK_WEEKDAYS[d.getDay()] : wdLongF.format(d),
		monthTitle: (d) => `${cap(kk ? KK_MONTHS[d.getMonth()] : monthF.format(d))} ${d.getFullYear()}`,
		countdown: (seconds) => {
			const s = Math.max(0, seconds);
			const d = Math.floor(s / 86400);
			const h = Math.floor(s % 86400 / 3600);
			const m = Math.floor(s % 3600 / 60);
			if (d > 0) return `${d}${u.d} ${h}${u.h}`;
			if (h > 0) return `${h}${u.h} ${m}${u.m}`;
			return `${m}:${String(s % 60).padStart(2, "0")}`;
		},
		classes: (n) => lang === "en" ? `${n} ${n === 1 ? "class" : "classes"}` : lang === "ru" ? `${n} ${RU_CLASSES[ruPlural.select(n)]}` : `${n} сабақ`
	};
}
// ../ios-scriptable/src/main.ts
var SCRIPT_NAME = "Schedule Widget";
var EDITOR = "https://mirast03.github.io/schedule-widget/";
/**
* A link to the editor that carries this schedule (?code=...): Safari keeps its own copy of the
* schedule, which may be empty or old, and the editor takes the newer one.
* `day` opens the editor's home screen on that day; `settings` opens the settings.
*/
function editorLink(s, opts = {}) {
	const q = [];
	if (opts.day) q.push(`day=${opts.day}`);
	if (s && (s.lessons.length || s.subjects.length)) q.push(`code=${encodeURIComponent(encodeCode(s))}`);
	return `${EDITOR}${q.length ? `?${q.join("&")}` : ""}${opts.settings ? "#/settings" : ""}`;
}
var fm = FileManager.local();
var FILE = fm.joinPath(fm.documentsDirectory(), "schedule-widget.json");
function loadSchedule() {
	if (!fm.fileExists(FILE)) return void 0;
	try {
		return parseSchedule(JSON.parse(fm.readString(FILE)));
	} catch {
		return;
	}
}
function importSchedule(text) {
	const s = decodeInput(text);
	fm.writeString(FILE, JSON.stringify(s));
	return s;
}
var TEXTS = {
	en: {
		updated: "Schedule updated",
		updatedText: "Classes saved: {n}. To add the widget: touch and hold the Home Screen → + → Scriptable → Add Widget, then tap it and choose “Schedule Widget” as the Script.",
		menuPaste: "Paste schedule from clipboard",
		menuSmall: "Preview small widget",
		menuMedium: "Preview medium widget",
		menuLarge: "Preview large widget",
		menuEditor: "Open the editor",
		failed: "Could not load the schedule",
		emptyClipboard: "The clipboard is empty. Copy the schedule code in the editor first.",
		ok: "OK",
		cancel: "Cancel"
	},
	ru: {
		updated: "Расписание обновлено",
		updatedText: "Сохранено пар: {n}. Чтобы добавить виджет: удерживайте палец на экране «Домой» → + → Scriptable → «Добавить виджет», затем нажмите на него и выберите Script «Schedule Widget».",
		menuPaste: "Вставить расписание из буфера",
		menuSmall: "Показать маленький виджет",
		menuMedium: "Показать средний виджет",
		menuLarge: "Показать большой виджет",
		menuEditor: "Открыть редактор",
		failed: "Не удалось загрузить расписание",
		emptyClipboard: "Буфер обмена пуст. Сначала скопируйте код расписания в редакторе.",
		ok: "OK",
		cancel: "Отмена"
	},
	kk: {
		updated: "Кесте жаңартылды",
		updatedText: "Сақталған сабақтар: {n}. Виджетті қосу үшін: «Басты экранды» басып тұрыңыз → + → Scriptable → «Виджет қосу», содан кейін оны басып, Script ретінде «Schedule Widget» таңдаңыз.",
		menuPaste: "Кестені буферден қою",
		menuSmall: "Кіші виджетті көрсету",
		menuMedium: "Орташа виджетті көрсету",
		menuLarge: "Үлкен виджетті көрсету",
		menuEditor: "Редакторды ашу",
		failed: "Кестені жүктеу мүмкін болмады",
		emptyClipboard: "Буфер бос. Алдымен редакторда кесте кодын көшіріңіз.",
		ok: "OK",
		cancel: "Болдырмау"
	}
};
var tx = (lang, key, vars = {}) => TEXTS[lang][key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
function errorText(i, e) {
	if (!(e instanceof ImportError)) return String(e);
	if (e.kind === "empty") return tx(i.lang, "emptyClipboard");
	const key = {
		notSchedule: "errNotSchedule",
		newerVersion: "errNewerVersion",
		invalid: "errInvalid"
	}[e.kind];
	return i.t(key, { detail: e.message });
}
var WHITE = "#FFFFFF";
var color = (hex, alpha = 1) => new Color(hex, alpha);
var span = (o) => `${formatTime(o.startMin)}–${formatTime(o.endMin)}`;
function text(parent, value, font, opacity = 1, hex = WHITE) {
	const t = parent.addText(value);
	t.font = font;
	t.textColor = color(hex);
	t.textOpacity = opacity;
	return t;
}
function hstack(parent, spacing = 0) {
	const s = parent.addStack();
	s.layoutHorizontally();
	s.centerAlignContent();
	s.spacing = spacing;
	return s;
}
function vstack(parent, spacing = 0) {
	const s = parent.addStack();
	s.layoutVertically();
	s.spacing = spacing;
	return s;
}
function bar(parent, hex, height, alpha = 1) {
	const b = parent.addStack();
	b.size = new Size(3, height);
	b.cornerRadius = 1.5;
	b.backgroundColor = color(hex, alpha);
}
/** A live countdown to `date`, drawn by iOS (it keeps ticking between refreshes). */
function timer(parent, date, size) {
	const d = parent.addDate(date);
	d.applyTimerStyle();
	d.font = Font.boldMonospacedSystemFont(size);
	d.textColor = color(WHITE);
	d.rightAlignText();
	d.lineLimit = 1;
	d.minimumScaleFactor = .6;
}
/** A small tappable symbol in the header: the gear or an arrow. */
function headerButton(parent, symbol, url) {
	const b = parent.addStack();
	b.url = url;
	b.setPadding(2, 5, 2, 5);
	const sym = SFSymbol.named(symbol);
	sym.applyFont(Font.boldSystemFont(11));
	const img = b.addImage(sym.image);
	img.imageSize = new Size(12, 12);
	img.tintColor = color(WHITE);
	img.imageOpacity = .6;
}
function view(s, now) {
	const i = makeI18n(s.lang ?? "en");
	const st = widgetState(s, now);
	const nextToday = st.next && st.nextDaysAhead === 0 ? st.next : void 0;
	const startedYet = st.today.length > 0 && momentOf(st.today[0].date, st.today[0].startMin) <= now;
	let main;
	if (st.current) main = {
		o: st.current,
		label: i.t("now"),
		until: momentOf(st.current.date, st.current.endMin),
		untilLabel: i.t("left")
	};
	else if (nextToday) main = {
		o: nextToday,
		label: i.t(startedYet ? "nextClass" : "firstClass"),
		until: momentOf(nextToday.date, nextToday.startMin),
		untilLabel: i.t("untilStart")
	};
	return {
		i,
		now,
		st,
		main,
		nextToday: st.current ? nextToday : void 0
	};
}
/** The card with the current or next class. */
function mainCard(parent, v, compact) {
	const { o, label, until, untilLabel } = v.main;
	const card = vstack(parent, compact ? 2 : 4);
	card.backgroundColor = color(o.subject.color, .16);
	card.cornerRadius = 12;
	card.setPadding(compact ? 8 : 10, 10, compact ? 8 : 10, 10);
	const top = hstack(card);
	text(top, label, Font.boldSystemFont(compact ? 9 : 10), 1, o.subject.color).lineLimit = 1;
	top.addSpacer();
	const row = hstack(card, 6);
	const name = text(row, o.subject.name, Font.boldSystemFont(compact ? 15 : 17));
	name.lineLimit = compact ? 2 : 1;
	name.minimumScaleFactor = .7;
	if (!compact) {
		row.addSpacer();
		const right = vstack(row);
		timer(right, until, 18);
		text(right, untilLabel, Font.systemFont(9.5), .6).rightAlignText();
	}
	const meta = hstack(card, 8);
	if (o.lesson.room) text(meta, o.lesson.room, Font.semiboldSystemFont(compact ? 11 : 12), .9).lineLimit = 1;
	text(meta, span(o), Font.mediumSystemFont(compact ? 11 : 12), .75).lineLimit = 1;
	if (compact) {
		const t = hstack(card, 4);
		timer(t, until, 15);
		text(t, untilLabel, Font.systemFont(9.5), .6).lineLimit = 1;
	}
}
/** "Next: Physics · Lab 2" and "Mon 11:00–11:50". */
function smallNext(parent, v, o, title) {
	const row = hstack(parent, 7);
	bar(row, o.subject.color, 24);
	const col = vstack(row, 1);
	const head = `${title ? `${title}: ` : ""}${o.subject.name}${o.lesson.room ? ` · ${o.lesson.room}` : ""}`;
	text(col, head, Font.semiboldSystemFont(11.5)).lineLimit = 1;
	const when = `${v.i.weekdayShort(parseDateKey(o.date))} ${span(o)}`;
	text(col, when, Font.systemFont(10.5), .65).lineLimit = 1;
}
/** "No classes today" / "Done for today" and the next class on a later day. */
function doneBlock(parent, v, compact) {
	const { i, st } = v;
	const col = vstack(parent, 4);
	const title = text(col, i.t(st.today.length ? "doneForToday" : "noClassesToday"), Font.boldSystemFont(compact ? 14 : 16));
	title.lineLimit = 2;
	title.minimumScaleFactor = .7;
	if (st.next) {
		const day = st.nextDaysAhead === 1 ? i.t("tomorrow") : i.weekdayLong(parseDateKey(st.next.date));
		text(col, i.t("nextOn", {
			day,
			time: formatTime(st.next.startMin)
		}), Font.systemFont(11), .75).lineLimit = 2;
		col.addSpacer(2);
		smallNext(col, v, st.next, "");
	}
}
/** Today's classes. `compact` (medium widget) shows only the start time, to leave room for the name. */
function todayList(parent, v, max, compact = false) {
	const { st, now } = v;
	const firstUpcoming = st.today.findIndex((o) => momentOf(o.date, o.endMin) > now);
	const from = Math.max(0, Math.min(firstUpcoming < 0 ? st.today.length : firstUpcoming, st.today.length - max));
	const list = vstack(parent, 3);
	for (const o of st.today.slice(from, from + max)) {
		const done = momentOf(o.date, o.endMin) <= now;
		const row = hstack(list, 6);
		if (st.current?.lesson.id === o.lesson.id) {
			row.backgroundColor = color(WHITE, .12);
			row.cornerRadius = 6;
		}
		row.setPadding(2, 5, 2, 5);
		const opacity = done ? .35 : .9;
		bar(row, o.subject.color, 13, done ? .5 : 1);
		const size = compact ? 10.5 : 11;
		const time = text(row, compact ? formatTime(o.startMin) : span(o), Font.regularMonospacedSystemFont(size), opacity);
		time.lineLimit = 1;
		const name = text(row, o.subject.name, Font.semiboldSystemFont(size), opacity);
		name.lineLimit = 1;
		name.minimumScaleFactor = .8;
		row.addSpacer();
		if (o.lesson.room) text(row, o.lesson.room, Font.regularMonospacedSystemFont(size), opacity).lineLimit = 1;
	}
}
/**
* The date and, on medium and large widgets, the buttons: ‹ › open the editor on the previous and next day
* (Scriptable widgets cannot change in place: every tap opens an app), ⚙ opens the settings.
* Small widgets have one tap target only (iOS), so they get no buttons.
*/
function header(parent, i, now, s, buttons) {
	const h = hstack(parent, 0);
	text(h, i.widgetDate(now), Font.semiboldSystemFont(11.5), .7).lineLimit = 1;
	h.addSpacer();
	if (!buttons) return;
	if (s?.lessons.length) {
		const day = (delta) => dateKey(addDays(now, delta));
		headerButton(h, "chevron.left", editorLink(s, { day: day(-1) }));
		headerButton(h, "chevron.right", editorLink(s, { day: day(1) }));
	}
	headerButton(h, "gearshape.fill", editorLink(s, { settings: true }));
}
function divider(parent) {
	const d = parent.addStack();
	d.size = new Size(0, 1);
	d.backgroundColor = color(WHITE, .15);
}
function emptyBlock(parent, i) {
	text(parent, i.t("emptyTitle"), Font.boldSystemFont(16));
	parent.addSpacer(4);
	text(parent, i.t("emptyHint"), Font.systemFont(11.5), .75).lineLimit = 3;
}
/** The next moment the widget content changes, so iOS can refresh it then. */
function nextChange(v) {
	const { st, now } = v;
	const midnight = momentOf(st.date, 1440);
	const times = st.today.flatMap((o) => [momentOf(o.date, o.startMin), momentOf(o.date, o.endMin)]).filter((d) => d > now);
	return times.length ? new Date(Math.min(...times.map((d) => d.getTime()))) : midnight;
}
function buildWidget(s, family, now = /* @__PURE__ */ new Date()) {
	const w = new ListWidget();
	const g = new LinearGradient();
	g.colors = [color("#1E2129"), color("#14161C")];
	g.locations = [0, 1];
	w.backgroundGradient = g;
	w.url = editorLink(s, { settings: !s?.lessons.length });
	const i = makeI18n(s?.lang ?? "en");
	if (family.startsWith("accessory")) return accessory(w, s, family, now);
	w.setPadding(12, 12, 12, 12);
	if (!s || s.lessons.length === 0) {
		header(w, i, now, s, family !== "small");
		w.addSpacer(8);
		emptyBlock(w, i);
		w.addSpacer();
		w.refreshAfterDate = new Date(now.getTime() + 216e5);
		return w;
	}
	const v = view(s, now);
	w.refreshAfterDate = nextChange(v);
	if (family === "small") {
		header(w, v.i, now, s, false);
		w.addSpacer(6);
		if (v.main) mainCard(w, v, true);
		else doneBlock(w, v, true);
		w.addSpacer();
		return w;
	}
	if (family === "medium") {
		header(w, v.i, now, s, true);
		w.addSpacer(6);
		const row = hstack(w, 10);
		row.topAlignContent();
		const left = vstack(row);
		left.size = new Size(150, 0);
		if (v.main) mainCard(left, v, true);
		else doneBlock(left, v, true);
		const right = vstack(row, 4);
		if (v.nextToday) smallNext(right, v, v.nextToday, v.i.t("next"));
		if (v.st.today.length) todayList(right, v, v.nextToday ? 3 : 4, true);
		w.addSpacer();
		return w;
	}
	header(w, v.i, now, s, true);
	w.addSpacer(8);
	if (v.main) {
		mainCard(w, v, false);
		if (v.nextToday) {
			w.addSpacer(8);
			smallNext(w, v, v.nextToday, v.i.t("next"));
		}
	} else doneBlock(w, v, false);
	if (v.st.today.length) {
		w.addSpacer(9);
		divider(w);
		w.addSpacer(8);
		todayList(w, v, 8);
	}
	w.addSpacer();
	return w;
}
/** Lock Screen widgets. iOS tints them, so they use plain white. */
function accessory(w, s, family, now) {
	w.setPadding(0, 0, 0, 0);
	const i = makeI18n(s?.lang ?? "en");
	if (!s || s.lessons.length === 0) {
		text(w, family === "accessoryCircular" ? "—" : i.t("emptyTitle"), Font.semiboldSystemFont(12));
		return w;
	}
	const v = view(s, now);
	w.refreshAfterDate = nextChange(v);
	const o = v.main?.o ?? v.st.next;
	if (!o) {
		text(w, i.t("noClassesToday"), Font.semiboldSystemFont(12));
		return w;
	}
	const room = o.lesson.room ? ` · ${o.lesson.room}` : "";
	if (family === "accessoryInline") {
		text(w, `${o.subject.name} ${formatTime(o.startMin)}${room}`, Font.systemFont(12));
		return w;
	}
	if (family === "accessoryCircular") {
		w.addSpacer();
		const t = text(w, formatTime(o.startMin), Font.boldSystemFont(13));
		t.minimumScaleFactor = .6;
		const n = text(w, o.lesson.room || o.subject.name, Font.systemFont(9));
		n.minimumScaleFactor = .6;
		n.lineLimit = 1;
		w.addSpacer();
		return w;
	}
	const label = v.main?.label ?? (v.st.nextDaysAhead === 1 ? i.t("tomorrow") : i.weekdayLong(parseDateKey(o.date)));
	text(w, `${label} · ${o.subject.name}`, Font.boldSystemFont(13)).lineLimit = 1;
	text(w, `${span(o)}${room}`, Font.systemFont(12)).lineLimit = 1;
	if (v.main) {
		const row = hstack(w, 4);
		const d = row.addDate(v.main.until);
		d.applyTimerStyle();
		d.font = Font.semiboldSystemFont(12);
		text(row, v.main.untilLabel, Font.systemFont(12), .8);
	}
	return w;
}
async function message(title, body, ok) {
	const a = new Alert();
	a.title = title;
	a.message = body;
	a.addAction(ok);
	await a.presentAlert();
}
async function tryImport(input, lang) {
	try {
		const s = importSchedule(input);
		const l = s.lang ?? "en";
		await message(tx(l, "updated"), tx(l, "updatedText", { n: s.lessons.length }), tx(l, "ok"));
		return s;
	} catch (e) {
		await message(tx(lang, "failed"), errorText(makeI18n(lang), e), tx(lang, "ok"));
		return;
	}
}
async function menu(s) {
	const lang = s?.lang ?? "en";
	const a = new Alert();
	a.title = SCRIPT_NAME;
	const actions = [
		"menuPaste",
		"menuSmall",
		"menuMedium",
		"menuLarge",
		"menuEditor"
	];
	for (const key of actions) a.addAction(tx(lang, key));
	a.addCancelAction(tx(lang, "cancel"));
	const choice = actions[await a.presentSheet()];
	if (choice === "menuPaste") {
		const imported = await tryImport(Pasteboard.paste() ?? "", lang);
		if (imported) await buildWidget(imported, "medium").presentMedium();
	} else if (choice === "menuSmall") await buildWidget(s, "small").presentSmall();
	else if (choice === "menuMedium") await buildWidget(s, "medium").presentMedium();
	else if (choice === "menuLarge") await buildWidget(s, "large").presentLarge();
	else if (choice === "menuEditor") Safari.open(editorLink(s, { settings: true }));
}
async function run() {
	const stored = loadSchedule();
	if (config.runsInWidget) Script.setWidget(buildWidget(stored, config.widgetFamily ?? "medium"));
	else if (args.queryParameters?.code) {
		const imported = await tryImport(args.queryParameters.code, stored?.lang ?? "en");
		if (imported) await buildWidget(imported, "medium").presentMedium();
	} else await menu(stored);
	Script.complete();
}
// ../ios-scriptable/src/entry.ts
await run();
