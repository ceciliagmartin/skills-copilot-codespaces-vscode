// Morning brief: a scheduled task reads Gmail and Google Calendar and writes data.json. This only shows it.
const M = Modifier, P = ColorProvider, { Normal, SemiBold } = FontWeight, HOUR = 3600000, DAY = 24 * HOUR;
const K = { ground: P("#C0D4FE", "#152448"), ink: P("#111E3B", "#ECF2FE"), soft: P("#37486C", "#B3BDD1"), box: P("#A8C4FE", "#21335E"), accent: P("#1B3D9C", "#ADC7FF"), onAccent: P("#FFFFFF", "#152448") };
const MAIL = "https://mail.google.com/", CAL = "https://calendar.google.com/", safe = u => (u.startsWith(MAIL) || u.startsWith(CAL) ? u : null);
// SYSTEM. K: the colors. E = edge(ctx).
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));   // how many rows show whole in about this room. pitch: 36 to 40 for 1 line, 48 to 52 for 2. These have room for large text
const text = v => (typeof v === "string" ? v.trim() : "");
// AGE. WAIT: the longest time between 2 runs (weekdays only: 3 days). Old after 2 waits and 1 hour, since the phone learns of a run with nothing new only at its hourly check.
const WAIT = DAY, OLD = 2 * WAIT + HOUR, stepOf = age => (age < 2 * DAY ? HOUR : DAY);
const sayAge = age => (age < OLD ? "" : Math.floor(age / stepOf(age)) + (age < 2 * DAY ? " hours" : " days"));
const nextAge = age => Math.max(DAY, age < OLD ? OLD : (Math.floor(age / stepOf(age)) + 1) * stepOf(age));   // the age at which the words change next. Not under 1 day: a phone that slept would call good data old

const tag = (t, lit, m) => Box(m.heightIn({ min: 24 }).background(lit ? K.accent : K.box, RoundedCornerShape(8)).padding({ horizontal: 6 }), { contentAlignment: Alignment.Center }, say(t || "Today", 13, FontWeight.Bold, lit ? K.onAccent : K.ink));
const wrap = (p, lit, beside, w, ...words) => beside ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(12) }, tag(p.when, lit, M.width(w)), Column(M.weight(1), ...words)) : [tag(p.when, lit, M), Spacer(M.height(4)), ...words];

widget = {
  initialState: { at: 0, headline: "", points: [] }, refreshMinutes: 60,
  // The phone puts the newest data.json into the storage under "data", also with the app closed, and then runs load(). A run can write less than the sample, so each level of the data is tested and cut.
  async load(ctx) {
    const d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    ctx.state.at = isNaN(at) ? 0 : at;
    ctx.state.headline = d ? text(d.headline) : "";
    ctx.state.points = (d && Array.isArray(d.points) ? d.points : []).filter(p => p && text(p.title)).slice(0, 8).map(p => ({ title: text(p.title), note: text(p.note), when: text(p.when), url: safe(text(p.url)) }));
  },
  // The phone keeps entries for 1 day.
  timeline(ctx) { const at = ctx.state.at + nextAge(ctx.now - ctx.state.at); return ctx.state.at && at - ctx.now <= DAY ? [{ at, state: {} }] : []; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, s = ctx.state, n = s.points.length, E = edge(ctx), large = f === "large", flat = H < 160;
    // plain: too little room for the headline and the notes, so the count leads and each row keeps its tag and title
    const plain = f === "small" || W < 170 || flat || (f === "wide" && W < 330), wide = f === "wide" && !plain;
    // The label: the count in the accent, after 2 missed runs with its age before it. The headline under it is the hero.
    const age = sayAge(ctx.now - s.at), old = s.at > 0 && age !== "";
    const count = !s.at ? "Brief" : (old ? (W < 300 ? "Old · " : age + " old · ") : "") + n + (n === 1 ? " thing" : " things");
    const head = plain ? (s.at ? count : "Brief soon") : !s.at ? "Soon" : s.headline || "All quiet", lh = z => Math.round(z * 1.34);
    const lines = (v, z, room, most) => Math.min(most, Math.ceil(String(v).length * 0.56 * z * ctx.fontScale / room));
    // Type: label, headline and rows one step apart; one step smaller in small and in low cells. In wide the headline column widens, then drops to 15, until the headline shows whole.
    const [zl, z1, z0] = plain || H < 170 ? [15, 17, 13] : [17, 20, 15], tall = (z, w) => lh(z) * lines(head, z, w - 2 * E, 9) * ctx.fontScale;
    const [lw, zh] = !wide ? [1, tall(z1, W) + 60 * ctx.fontScale <= H - E - 8 ? z1 : 15] : [[W < 300 ? 0.5 : 0.42, z1], [0.6, z1], [0.6, 15], [0.7, 15]].find(([l, z]) => tall(z, W * l) + (old ? lh(zl) * ctx.fontScale + 4 : 0) <= H - 2 * E) || [0.7, 15], hw = (wide ? W * lw : W) - 2 * E;
    // Rows: title over note, each whole, 2 columns from 600 wide. The k rows that show whole share the list by their own heights. Notes show from 190 high, as a note can hold a caution: rows go to 13 over 13 where 2 would not fit at 15, and a row grows to hold its whole note. The label goes where 1 row would not fit.
    const cols = W >= 600 ? 2 : 1, rw = ((wide ? W * (1 - lw) - E : W - 2 * E) - (cols - 1) * 8) / cols - 24, TW = Math.round((rw < 240 ? 62 : 76) * Math.min(ctx.fontScale, 1.3)), beside = rw - TW - 12 >= 88, tw = beside ? rw - TW - 12 : rw;
    const notes = !plain && (large || W >= 600), sum = a => a.reduce((x, y) => x + y, 0) * ctx.fontScale;
    const rowsAt = z => Array.from({ length: Math.ceil(n / cols) }, (_, r) => 12 + Math.max(...s.points.slice(r * cols, r * cols + cols).map(p => lh(z) * lines(p.title, z, tw, 4) + (notes && p.note ? 4 + lh(z) * lines(p.note, z, tw, 9) : 0) + (beside ? 0 : 28))));
    const headH = lab => flat ? 4 : wide ? E : E + (lab ? lh(zl) * lines(count, zl, hw, 2) + 4 : 0) + lh(zh) * lines(head, zh, hw, 9) + 12, roomOf = lab => H - headH(lab) - 8;
    const zr = notes && roomOf(true) < sum(rowsAt(z0)) ? 13 : z0, ph = rowsAt(zr);
    const lab = !plain && (old || !n) || !plain && roomOf(true) >= sum(ph.slice(0, 1)), room = roomOf(lab);
    let k = 1; while (k < ph.length && sum(ph.slice(0, k + 1)) <= room) k++;
    const share = sum(ph.slice(0, k)) / ctx.fontScale;
    const row = (i, p) => Box(M.fillMaxWidth().fillParentMaxHeight(ph[Math.floor(i / cols)] / share).padding({ vertical: 2 }), { contentAlignment: Alignment.CenterStart },
      Column(M.fillMaxSize().padding({ horizontal: 12 }).clickable(openUrl(p.url)), { verticalArrangement: Arrangement.Center }, wrap(p, i === 0, beside, TW,
        say(p.title, zr, SemiBold, K.ink, M, { maxLines: 4 }), notes && p.note ? say(p.note, zr, Normal, K.soft, M.padding({ top: 4 }), { maxLines: 9 }) : null)));
    const wl = wide && (old && s.at > 0 || lab && tall(zh, W * lw) + lh(zl) * ctx.fontScale <= H - 2 * E - 4);
    const lead = Column(M.padding({ horizontal: E, top: E, bottom: wide ? 0 : 12 }), (wide ? wl : lab) ? say(count, zl, SemiBold, K.accent, M.padding({ bottom: 4 }), { maxLines: 2 }) : null, say(head, zh, FontWeight.Bold, K.ink, M, { maxLines: 9 }));
    // The points as 1 list; with none, the state in its place.
    const list = m => n
      ? LazyVerticalGrid(m.padding({ horizontal: E - 12, bottom: 8 }), { columns: GridCells.Fixed(cols), horizontalArrangement: Arrangement.spacedBy(8) }, itemsIndexed(s.points, { key: i => "p" + i }, row))
      : Box(m.padding({ horizontal: E, bottom: E }), { contentAlignment: Alignment.CenterStart }, say(s.at ? "Nothing waits" : "It comes soon", zr, Normal, K.soft, M, { maxLines: 2 }));
    return Surface({ color: K.ground, contentColor: K.ink }, flat && n ? list(M.fillMaxSize().padding({ top: 4 })) : wide
      ? Row(M.fillMaxSize(), Column(M.weight(lw).fillMaxHeight(), lead), list(M.weight(1 - lw).fillMaxHeight().padding({ top: E - 12 })))
      : Column(M.fillMaxSize(), lead, list(M.weight(1).fillMaxWidth())));
  },
};
