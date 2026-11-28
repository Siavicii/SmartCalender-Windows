// Smart Cal Windows — Jalali / Kurdish / Gregorian Date Helper
const FA_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
];
const KU_MONTHS = [
  "خاکەلێوە", "گوڵان", "جۆزەردان", "پووشپەڕ", "گەلاوێژ", "خەرمانان",
  "ڕەزبەر", "گەڵاڕێزان", "سەرماوەز", "بەفرانبار", "ڕێبەندان", "ڕەشەمە"
];
const EN_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const FA_WDS = ["یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه", "شنبه"];
const KU_WDS = ["یەکشەممە", "دووشەممە", "سێشەممە", "چوارشەممە", "پێنجشەممە", "هەینی", "شەممە"];
const EN_WDS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toFaDigits(v) {
  return String(v).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
}

function g2j(gy, gm, gd) {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = (gm > 2) ? (gy + 1) : gy;
  let days = 355666 + (365 * gy) + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g_d_m[gm - 1];
  let jy = -1595 + (33 * Math.floor(days / 12053));
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = (days < 186) ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + ((days < 186) ? (days % 31) : ((days - 186) % 30));
  return { jy, jm, jd };
}

function getTodaySummary(calType = "jalali", lang = "fa") {
  const now = new Date();
  const gy = now.getFullYear();
  const gm = now.getMonth() + 1;
  const gd = now.getDate();
  const dow = now.getDay();
  const j = g2j(gy, gm, gd);
  const kuYear = j.jy + 1321;

  const isEn = (calType === "gregorian" || lang === "en");
  const isKu = (calType === "kurdish" || lang === "ku");

  const dayNumber = isEn ? gd : j.jd;
  const usePersianDigits = !isEn;

  const faFull = `${FA_WDS[dow]} ${toFaDigits(j.jd)} ${FA_MONTHS[j.jm - 1]} ${toFaDigits(j.jy)}`;
  const kuFull = `${KU_WDS[dow]} ${toFaDigits(j.jd)}ی ${KU_MONTHS[j.jm - 1]} ${toFaDigits(kuYear)}`;
  const enFull = `${EN_WDS[dow]}, ${gd} ${EN_MONTHS[gm - 1]} ${gy}`;

  let primaryTitle = faFull;
  let secondaryLine = `${toFaDigits(j.jd)} ${KU_MONTHS[j.jm - 1]} ${toFaDigits(kuYear)}  •  ${gd} ${EN_MONTHS[gm - 1]} ${gy}`;
  if (isKu) {
    primaryTitle = kuFull;
    secondaryLine = `${toFaDigits(j.jd)} ${FA_MONTHS[j.jm - 1]} ${toFaDigits(j.jy)}  •  ${gd} ${EN_MONTHS[gm - 1]} ${gy}`;
  } else if (isEn) {
    primaryTitle = enFull;
    secondaryLine = `${toFaDigits(j.jd)} ${FA_MONTHS[j.jm - 1]} ${toFaDigits(j.jy)}  •  ${toFaDigits(j.jd)} ${KU_MONTHS[j.jm - 1]} ${toFaDigits(kuYear)}`;
  }

  return {
    gy, gm, gd, dow, jy: j.jy, jm: j.jm, jd: j.jd, kuYear,
    dayNumber, usePersianDigits,
    primaryTitle, secondaryLine,
    tooltip: `Smart Cal\n${primaryTitle}\n${secondaryLine}`
  };
}

module.exports = {
  FA_MONTHS, KU_MONTHS, EN_MONTHS, FA_WDS, KU_WDS, EN_WDS,
  toFaDigits, g2j, getTodaySummary
};
