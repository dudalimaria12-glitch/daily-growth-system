export const TIMEZONE = "America/Fortaleza";

export function formatToday(date = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function greeting(date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", { timeZone: TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(date),
  );
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** Segunda a domingo da semana atual, no fuso da usuária. */
export function currentWeekDays(date = new Date()) {
  const local = new Date(date.toLocaleString("en-US", { timeZone: TIMEZONE }));
  const day = (local.getDay() + 6) % 7; // 0 = segunda
  const monday = new Date(local);
  monday.setDate(local.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      key: d.toISOString().slice(0, 10),
      weekday: new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(d).replace(".", ""),
      day: d.getDate(),
      isToday: i === day,
    };
  });
}
