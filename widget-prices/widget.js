// Axolotl prices: a scheduled task writes today's prices to data.json. The phone keeps the lowest price that it has seen.
const M = Modifier, P = ColorProvider, W4 = FontWeight, DAY = 86400000;
const K = { ground: P("#0F4C5C", "#0A323D"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#BFD8DF", "#AFC6CD"), pink: P("#FFB3C7", "#F2A3B9"), gill: P("#D9688A", "#C95C7E"), act: P("#8CF2A0", "#8CF2A0"), close: P("#FFD24D", "#FFD24D"), eye: P("#2B1420", "#2B1420"), line: P("#2F6B7C", "#24515E") };
const HOSTS = ["www.geeknetic.es", "gpuprix.com", "rampricehistory.com", "www.publico.es", "pricespy.es", "www.pccomponentes.com", "www.idealo.es", "www.coolmod.com"];
const ACT = 1.05, CLOSE = 1.15; // up to 5% over the lowest price: act. Up to 15%: close
const OLD = 2 * DAY + 3600000;
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const str = v => (typeof v === "string" ? v.trim() : ""), num = v => (typeof v === "number" && v > 0 && isFinite(v) ? v : 0);
const euro = n => "€" + Math.round(n).toLocaleString("en-US");
// What to do about a part. An undated or old price is to be checked first, never a "Buy".
const stateOf = (p, old) => !p.price ? { rank: 4, word: "No price", color: K.soft } : !p.low ? { rank: 3, word: "Watch", color: K.soft }
  : p.price <= p.low * ACT ? { rank: 0, word: p.dated && !old ? "Buy" : "Check", color: K.act } : p.price <= p.low * CLOSE ? { rank: 1, word: "Close", color: K.close } : { rank: 2, word: "Wait", color: K.soft };

// The head of an axolotl. Each of its 6 gills is a part: the closer to its lowest price, the longer. Green: act. Yellow: close. A "~" before a price: its source shows no recent date.
const axolotl = (w, h, parts) => Canvas(M.size(w, h).semantics({ contentDescription: "Axolotl. At the lowest price: " + (parts.filter(p => stateOf(p).rank === 0).map(p => p.name).join(", ") || "none") }), { viewport: [180, 104] }, d => {
  for (let i = 0; i < 6; i++) { // feathery gills that sweep up and out: 0-2 left, 3-5 right, top to bottom
    const p = parts[i], side = i < 3 ? -1 : 1, a = [-0.95, -0.42, 0.08][i % 3], c = p && p.price && p.low ? Math.max(0, Math.min(1, 2 - p.price / p.low)) : 0, len = 18 + 20 * c;
    const x0 = 90 + side * [30, 42, 46][i % 3], y0 = [48, 56, 66][i % 3], rank = p ? stateOf(p).rank : 9, color = rank === 0 ? K.act : rank === 1 ? K.close : K.gill, at = (l, off) => Offset(x0 + side * (l * Math.cos(a) - off * Math.sin(a)), y0 + l * Math.sin(a) + off * Math.cos(a));
    d.drawLine({ color, start: at(0, 0), end: at(len, 0), strokeWidth: 7, cap: StrokeCap.Round });
    for (let l = 10; l < len; l += 8) for (const o of [-7, 7]) d.drawLine({ color, start: at(l - 3, 0), end: at(l + 2, o), strokeWidth: 4, cap: StrokeCap.Round });
  }
  d.drawOval({ color: K.pink, topLeft: Offset(38, 34), size: Size(104, 66) });
  d.drawCircle({ color: K.eye, radius: 4.5, center: Offset(56, 62) });
  d.drawCircle({ color: K.eye, radius: 4.5, center: Offset(124, 62) });
  d.drawPath({ path: Path("M72 74 Q90 86 108 74"), color: K.eye, style: Stroke({ width: 3.5, cap: StrokeCap.Round }) });
});

widget = {
  initialState: { at: 0, parts: [] }, refreshMinutes: 60,
  async load(ctx) {
    const d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    if (isNaN(at)) { ctx.state.at = 0; ctx.state.parts = []; return; }
    const seen = storage.get("lows", {}); // {part: {low, high, first, last}}: what this phone has seen itself
    ctx.state.at = at;
    ctx.state.parts = (Array.isArray(d.parts) ? d.parts : []).filter(p => p && str(p.name)).slice(0, 6).map(p => {
      const key = str(p.name), price = num(p.price), old = seen[key], told = num(p.low), url = str(p.url);
      if (price) seen[key] = { low: old ? Math.min(old.low, price) : price, high: Math.max(old && old.high || 0, price), first: old ? old.first : at, last: at };
      // With no published low, the phone's own one counts after 14 days and a real drop: else a price that never moved would look like a bargain
      const mine = seen[key], own = mine && (told || (mine.last - mine.first >= 14 * DAY && (mine.high || 0) > mine.low * CLOSE)) ? mine.low : 0;
      const low = told && own ? Math.min(told, own) : told ? Math.min(told, price || told) : own;
      return { name: str(p.name), model: str(p.model), price, shop: str(p.shop), low, dated: p.dated === true, url: HOSTS.some(h => url.startsWith("https://" + h + "/")) ? url : null };
    });
    storage.set("lows", seen);
  },
  timeline(ctx) { const at = ctx.state.at + Math.max(DAY, ctx.now - ctx.state.at < OLD ? OLD : (Math.floor((ctx.now - ctx.state.at) / DAY) + 1) * DAY); return ctx.state.at && at - ctx.now <= DAY ? [{ at, state: {} }] : []; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), s = ctx.state, parts = s.parts, wide = ctx.size === "wide", large = ctx.size === "large", small = ctx.size === "small";
    const age = ctx.now - s.at, old = s.at > 0 && age >= OLD, ago = Math.floor(age / DAY) + " d old", n = parts.length, sum = parts.reduce((a, p) => a + p.price, 0), whole = n > 0 && parts.every(p => p.price);
    const pitch = H < 160 ? 34 : small ? 47 : 50;
    const ranked = parts.map(p => ({ ...p, st: stateOf(p, old) })).sort((a, b) => a.st.rank - b.st.rank), act = ranked.filter(p => p.st.rank === 0), close = ranked.filter(p => p.st.rank === 1);
    const top = act[0] ?? close[0], tone = top ? top.st.color : K.ink; // the color of the total: green act, yellow close, white nothing to do
    const verdict = !n ? (s.at ? "No prices" : "PC parts") : old ? ago : act.length ? (act.length > 1 ? "Act on " + act.length : act[0].st.word + " " + act[0].name) : close.length ? (close.length > 1 ? close.length + " are close" : close[0].name + " is close") : "Nothing to do";
    const mood = top && !old ? tone : K.soft;
    const amount = (parts.every(p => p.dated || !p.price) ? "" : "~") + euro(sum) + (whole ? "" : "+"); // "+": a part has no price
    const total = !n || wide ? null : large
      ? Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom }, say(amount, 28, W4.Bold, tone), W >= 330 ? say(" total", 15, W4.Normal, K.soft) : null, Spacer(M.weight(1)), say(verdict, 15, W4.SemiBold, mood))
      : Column(M.fillMaxWidth(), Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, W >= 150 ? say("Total", 15, W4.Normal, K.soft) : null, W >= 150 ? Spacer(M.weight(1)) : null, say(amount, 20, W4.Bold, tone)), small ? null : say(verdict, 13, W4.SemiBold, mood));

    const row = (i, p) => {
      const price = say(p.price ? (p.dated ? "" : "~") + euro(p.price) : "–", 15, W4.Bold, K.ink), over = p.price && p.low ? Math.round((p.price / p.low - 1) * 100) : 0, full = large && W >= 330;
      const word = say(p.st.word, 13, W4.Bold, p.st.color), low = say(!p.low ? "no low yet".slice(0, W < 150 ? 6 : 10) : (W < 150 && p.low >= 1000 ? "" : "low ") + euro(p.low) + (full && over > 0 ? " +" + over + "%" : ""), 13, W4.Normal, K.soft);
      const line = (...kids) => Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, ...kids);
      const words = pitch > 34
        ? [Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) },
          line(say(full && p.price ? p.name + " · " + p.shop : p.name, 15, W4.SemiBold, K.ink, M.weight(1)), price),
          line(word, full ? say(" · " + p.model, 13, W4.Normal, K.soft, M.weight(1)) : Spacer(M.weight(1)), low))]
        : [say(p.name, 15, W4.SemiBold, K.ink), Spacer(M.width(8)), word, Spacer(M.weight(1)), price];
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(openUrl(p.url)), { verticalAlignment: Alignment.CenterVertically }, ...words);
    };
    // The picture takes what the rows leave, within limits
    const headH = total ? (large ? 34 : small ? 24 : 40) * ctx.fontScale + 8 : 0, rowsH = n * pitch * Math.min(ctx.fontScale, 1.2);
    const picH = wide ? Math.min(H < 150 ? H - 24 - 32 * ctx.fontScale : H - 2 * E - 66, (W * 0.42 - E) * 104 / 180) : small ? Math.max(40, (H - 2 * E) * 0.28) : Math.max(84, Math.min(W * 0.6, H - 2 * E - headH - 12 - rowsH));
    const picW = Math.min(picH * 180 / 104, wide ? W * 0.4 - E : W - 2 * E - (large ? 112 : 0)), pic = axolotl(picW, picW * 104 / 180, parts);
    const room = wide ? H - 24 : H - 2 * E - headH - picW * 104 / 180 - (small ? 4 : 12), k = Math.min(Math.max(1, n), fits(room, pitch, ctx));
    const names = (from, end) => Column(M.weight(1).height(picW * 104 / 180), { verticalArrangement: Arrangement.SpaceEvenly, horizontalAlignment: end ? Alignment.End : Alignment.Start }, parts.slice(from, from + 3).map(p => say(p.name, 13, W4.SemiBold, stateOf(p).color)));
    const scene = large && n ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(6), verticalAlignment: Alignment.CenterVertically }, names(0, true), pic, names(3, false)) : Box(M.fillMaxWidth(), { contentAlignment: Alignment.Center }, pic);
    const list = m => n ? LazyColumn(m, itemsIndexed(ranked, { key: (i, p) => p.name }, row))
      : Column(m, { verticalArrangement: Arrangement.Center }, say(verdict, 20, W4.Bold, K.ink), Spacer(M.height(4)), say(s.at ? "Next try soon" : "Prices soon", 13, W4.Normal, K.soft));
    return Surface({ color: K.ground, contentColor: K.ink }, wide
      ? Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { horizontalArrangement: Arrangement.spacedBy(12), verticalAlignment: Alignment.CenterVertically },
        Column(M.width(Math.max(picW, 84 * ctx.fontScale)), { horizontalAlignment: Alignment.CenterHorizontally }, pic, n ? [Spacer(M.height(H < 150 ? 2 : 8)), say(amount, W < 330 ? 17 : 20, W4.Bold, tone), H < 150 ? null : say(verdict, 13, W4.SemiBold, mood)] : null), list(M.weight(1).fillMaxHeight()))
      : Column(M.fillMaxSize().padding(E), total ? [total, Spacer(M.height(8))] : null, scene, Spacer(M.height(small ? 4 : 12)), old && small ? say(ago, 13, W4.Normal, K.soft) : null, list(M.weight(1).fillMaxWidth())));
  },
};
