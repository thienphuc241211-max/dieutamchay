/**
 * Vietnamese Lunar Calendar (Âm lịch Việt Nam, UTC+7)
 * Standard astronomical algorithm (Jean Meeus / Hồ Ngọc Đức)
 * Zero external dependencies — computes today's lunar date & next Mùng 1 / Rằm.
 */
(function (global) {
  "use strict";

  const PI = Math.PI;
  const TZ = 7; // Vietnam UTC+7

  function INT(d) {
    return Math.floor(d);
  }

  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12);
    const y = yy + 4800 - a;
    const m = mm + 12 * a - 3;
    let jd =
      dd +
      INT((153 * m + 2) / 5) +
      365 * y +
      INT(y / 4) -
      INT(y / 100) +
      INT(y / 400) -
      32045;
    if (jd < 2299161) {
      jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    }
    return jd;
  }

  function jdToDate(jd) {
    let a, b, c;
    if (jd > 2299160) {
      a = jd + 32044;
      b = INT((4 * a + 3) / 146097);
      c = a - INT((b * 146097) / 4);
    } else {
      b = 0;
      c = jd + 32082;
    }
    const d = INT((4 * c + 3) / 1461);
    const e = c - INT((1461 * d) / 4);
    const m = INT((5 * e + 2) / 153);
    const day = e - INT((153 * m + 2) / 5) + 1;
    const month = m + 3 - 12 * INT(m / 10);
    const year = b * 100 + d - 4800 + INT(m / 10);
    return { day: day, month: month, year: year };
  }

  function getNewMoonDay(k, timeZone) {
    const T = k / 1236.85;
    const T2 = T * T;
    const T3 = T2 * T;
    const dr = PI / 180;
    let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) {
      deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
    } else {
      deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    }
    const JdNew = Jd1 + C1 - deltat;
    return INT(JdNew + 0.5 + timeZone / 24);
  }

  function getSunLongitude(jdn, timeZone) {
    const T = (jdn - 2451545.5 - timeZone / 24) / 36525;
    const T2 = T * T;
    const dr = PI / 180;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
    let L = L0 + DL;
    L = L * dr;
    L = L - PI * 2 * INT(L / (PI * 2));
    return INT((L / PI) * 6);
  }

  function getLunarMonth11(yy, timeZone) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k, timeZone);
    const sunLong = getSunLongitude(nm, timeZone);
    if (sunLong >= 9) {
      nm = getNewMoonDay(k - 1, timeZone);
    }
    return nm;
  }

  function getLeapMonthOffset(a11, timeZone) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last = 0;
    let i = 1;
    let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    do {
      last = arc;
      i++;
      arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    } while (arc !== last && i < 14);
    return i - 1;
  }

  function solarToLunar(dd, mm, yy) {
    const dayNumber = jdFromDate(dd, mm, yy);
    const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
    let monthStart = getNewMoonDay(k + 1, TZ);
    if (monthStart > dayNumber) {
      monthStart = getNewMoonDay(k, TZ);
    }
    let a11 = getLunarMonth11(yy, TZ);
    let b11 = a11;
    let lunarYear;
    if (a11 >= monthStart) {
      lunarYear = yy;
      a11 = getLunarMonth11(yy - 1, TZ);
    } else {
      lunarYear = yy + 1;
      b11 = getLunarMonth11(yy + 1, TZ);
    }
    const lunarDay = dayNumber - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let lunarLeap = false;
    let lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      const leapMonthDiff = getLeapMonthOffset(a11, TZ);
      if (diff >= leapMonthDiff) {
        lunarMonth = diff + 10;
        if (diff === leapMonthDiff) lunarLeap = true;
      }
    }
    if (lunarMonth > 12) lunarMonth -= 12;
    if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;

    return {
      day: lunarDay,
      month: lunarMonth,
      year: lunarYear,
      leap: lunarLeap,
      jd: dayNumber
    };
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatSolar(d) {
    return pad2(d.day) + "/" + pad2(d.month) + "/" + d.year;
  }

  function formatLunar(l) {
    return pad2(l.day) + "/" + pad2(l.month) + (l.leap ? " (nhuận)" : "") + " Âm lịch";
  }

  function getUpcomingVegetarianDays(dateObj) {
    const now = dateObj || new Date();
    const dd = now.getDate();
    const mm = now.getMonth() + 1;
    const yy = now.getFullYear();

    const todayLunar = solarToLunar(dd, mm, yy);
    const todaySolar = { day: dd, month: mm, year: yy };
    const startJd = todayLunar.jd;

    let nextMung1 = null;
    let nextRam = null;

    for (let offset = 0; offset <= 35; offset++) {
      const s = jdToDate(startJd + offset);
      const l = solarToLunar(s.day, s.month, s.year);
      if (l.day === 1 && !nextMung1) {
        nextMung1 = { offset: offset, solar: s, lunar: l };
      }
      if (l.day === 15 && !nextRam) {
        nextRam = { offset: offset, solar: s, lunar: l };
      }
      if (nextMung1 && nextRam) break;
    }

    const isChayDay = todayLunar.day === 1 || todayLunar.day === 15;
    let nearest = nextRam;
    let nearestLabel = "Ngày Rằm";
    if (nextMung1 && (!nextRam || nextMung1.offset < nextRam.offset)) {
      nearest = nextMung1;
      nearestLabel = "Mùng 1";
    }

    return {
      todaySolar: todaySolar,
      todaySolarText: formatSolar(todaySolar),
      todayLunar: todayLunar,
      todayLunarText: formatLunar(todayLunar),
      isChayDay: isChayDay,
      isRam: todayLunar.day === 15,
      isMung1: todayLunar.day === 1,
      nextMung1: nextMung1,
      nextRam: nextRam,
      nearest: nearest,
      nearestLabel: nearestLabel,
      formatSolar: formatSolar,
      formatLunar: formatLunar
    };
  }

  global.DieuTamLunar = {
    solarToLunar: solarToLunar,
    getUpcomingVegetarianDays: getUpcomingVegetarianDays
  };
})(window);
