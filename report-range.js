// Find the first instant of a local calendar day, even across offset changes.
function dayStart(date, format) {
  const utc = Date.parse(date);
  let low = utc - 86400000, high = utc + 86400000;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (format.format(mid) < date) low = mid + 1;
    else high = mid;
  }
  return low / 1000;
}

export function reportRange({from, till}, timezone, now = Date.now()) {
  const format = new Intl.DateTimeFormat("sv-SE", {timeZone: timezone});
  const valid = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
    && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  if (!valid(from) || !valid(till) || from > till || till > format.format(now)) {
    throw Object.assign(new Error("Choose both dates in order, ending today or earlier."), {status:422});
  }
  const next = new Date(Date.parse(till) + 86400000).toISOString().slice(0,10);
  return {oldest:String(dayStart(from, format)), latest:String(dayStart(next, format)),
    period:from+" to "+till+" ("+timezone+")"};
}
