/**
 * Ethiopian Calendar (E.C.) date & time formatting helper using Africa/Addis_Ababa (EAT).
 * Converts Gregorian YYYY-MM-DD or Date/ISO strings deterministically into Ethiopian Calendar dates.
 */

const ETHIOPIC_MONTHS = {
  English: [
    "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit",
    "Megabit", "Miazia", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume",
  ],
  Amharic: [
    "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት",
    "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜ",
  ],
  Sidama: [
    "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit",
    "Megabit", "Miazia", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume",
  ],
};

function getEatYmd(dateInput) {
  if (!dateInput) return null;
  const raw = String(dateInput).trim();
  const ymdMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    return {
      year: Number(ymdMatch[1]),
      month: Number(ymdMatch[2]),
      day: Number(ymdMatch[3]),
    };
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return null;
  try {
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Addis_Ababa",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(dt);
    const parts = formatted.split("-").map(Number);
    return { year: parts[0], month: parts[1], day: parts[2] };
  } catch {
    return {
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
      day: dt.getUTCDate(),
    };
  }
}

function gregorianToJdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yAdj = y + 4800 - a;
  const mAdj = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * mAdj + 2) / 5) +
    365 * yAdj +
    Math.floor(yAdj / 4) -
    Math.floor(yAdj / 100) +
    Math.floor(yAdj / 400) -
    32045
  );
}

const ETHIOPIC_EPOCH_JDN = 1723856; // Exact JDN of Meskerem 1, Year 0/1 offset for Amete Mihret

export function toEthiopianCalendar(dateInput) {
  const ymd = getEatYmd(dateInput);
  if (!ymd) return null;
  const jdn = gregorianToJdn(ymd.year, ymd.month, ymd.day);
  const r = (jdn - ETHIOPIC_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIC_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

export function formatEthiopianCalendarDate(dateInput, language = "English", ethTimeLabel = "") {
  const ec = toEthiopianCalendar(dateInput);
  if (!ec) return "—";
  const months = ETHIOPIC_MONTHS[language] || ETHIOPIC_MONTHS.English;
  const monthName = months[ec.month - 1] || months[0];
  const suffix = language === "Amharic" ? "ዓ.ም" : "E.C.";
  const dateText = `${monthName} ${ec.day}, ${ec.year} ${suffix}`;
  return ethTimeLabel ? `${dateText} (${ethTimeLabel} LT)` : dateText;
}
