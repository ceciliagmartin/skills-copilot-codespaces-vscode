// Axolotl prices: a scheduled task writes today's prices to data.json. The phone keeps the lowest price that it has seen.
const M = Modifier, P = ColorProvider, W4 = FontWeight, DAY = 86400000;
const K = { ground: P("#0F4C5C", "#0A323D"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#BFD8DF", "#AFC6CD"), pink: P("#FFB3C7", "#F2A3B9"), gill: P("#D9688A", "#C95C7E"), lit: P("#FFE066", "#FFE066"), eye: P("#2B1420", "#2B1420"), line: P("#2F6B7C", "#24515E") };
const HOSTS = ["www.geeknetic.es", "gpuprix.com", "rampricehistory.com", "www.publico.es", "pricespy.es", "www.pccomponentes.com", "www.idealo.es", "www.coolmod.com"];
const NEAR = 1.05; // a price up to 5% over the lowest counts as "at its lowest"
const OLD = 2 * DAY + 3600000;
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const str = v => (typeof v === "string" ? v.trim() : ""), num = v => (typeof v === "number" && v > 0 && isFinite(v) ? v : 0);
const euro = n => "€" + Math.round(n).toLocaleString("en-US");
const near = p => p.price > 0 && p.low > 0 && p.price <= p.low * NEAR;

// The head of an axolotl. Each of its 6 gills is a part: the closer to its lowest price, the longer. Yellow: at its lowest. A "~" before a price: its source shows no recent date.
const axolotl = (w, h, parts) => Canvas(M.size(w, h).semantics({ contentDescription: "Axolotl. At the lowest price: " + (parts.filter(near).map(p => p.name).join(", ") || "none") }), { viewport: [180, 104] }, d => {
  for (let i = 0; i < 6; i++) { // feathery gills that sweep up and out: 0-2 left, 3-5 right, top to bottom
    const p = parts[i], side = i < 3 ? -1 : 1, a = [-0.95, -0.42, 0.08][i % 3], c = p && p.price && p.low ? Math.max(0, Math.min(1, 2 - p.price / p.low)) : 0, len = 18 + 20 * c;
    const x0 = 90 + side * [30, 42, 46][i % 3], y0 = [48, 56, 66][i % 3], color = p && near(p) ? K.lit : K.gill, at = (l, off) => Offset(x0 + side * (l * Math.cos(a) - off * Math.sin(a)), y0 + l * Math.sin(a) + off * Math.cos(a));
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
    const seen = storage.get("lows", {}); // {part: {low, first, last}}: what this phone has seen itself
    ctx.state.at = at;
    ctx.state.parts = (Array.isArray(d.parts) ? d.parts : []).filter(p => p && str(p.name)).slice(0, 6).map(p => {
      const key = str(p.name), price = num(p.price), old = seen[key], told = num(p.low), url = str(p.url);
      if (price) seen[key] = { low: old ? Math.min(old.low, price) : price, first: old ? old.first : at, last: at };
      const own = seen[key] && seen[key].last - seen[key].first >= DAY / 2 ? seen[key].low : 0; // on the first day there is nothing to compare with
      const low = told && own ? Math.min(told, own) : told ? Math.min(told, price || told) : own;
      return { name: str(p.name), model: str(p.model), price, shop: str(p.shop), low, dated: p.dated === true, url: HOSTS.some(h => url.startsWith("https://" + h + "/")) ? url : null };
    });
    storage.set("lows", seen);
  },
  timeline(ctx) { const at = ctx.state.at + Math.max(DAY, ctx.now - ctx.state.at < OLD ? OLD : (Math.floor((ctx.now - ctx.state.at) / DAY) + 1) * DAY); return ctx.state.at && at - ctx.now <= DAY ? [{ at, state: {} }] : []; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), s = ctx.state, parts = s.parts, wide = ctx.size === "wide", large = ctx.size === "large", small = ctx.size === "small";
    const age = ctx.now - s.at, old = s.at > 0 && age >= OLD, ago = Math.floor(age / DAY) + " d old", n = parts.length, sum = parts.reduce((a, p) => a + p.price, 0), whole = n > 0 && parts.every(p => p.price), lit = parts.filter(near).length;
    const listW = wide ? W * (W >= 330 ? 0.6 : 0.56) - E : W - 2 * E, two = !small && H >= 160 && listW >= 170, pitch = two ? 50 : H < 160 ? 34 : small ? 47 : 50;
    const verdict = !n ? (s.at ? "No prices" : "PC parts") : lit ? lit + " at lowest" : "None at lowest";
    const total = n && large ? Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom }, say(whole ? (parts.every(p => p.dated) ? "" : "~") + euro(sum) : n + " parts", 28, W4.Bold, K.ink, M.weight(1)), say(old ? ago : verdict, 15, W4.SemiBold, lit ? K.lit : K.soft)) : null;

    const row = (i, p) => {
      const price = say(p.price ? (p.dated ? "" : "~") + euro(p.price) : "–", 15, W4.Bold, near(p) ? K.lit : K.ink), over = p.price && p.low ? Math.round((p.price / p.low - 1) * 100) : 0;
      const low = near(p) ? "lowest" : p.low ? "low " + euro(p.low) : "no low yet";
      const words = two
        ? [Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say(large && W >= 330 && p.price ? p.name + " · " + p.shop : p.name, 15, W4.SemiBold, K.ink), say(!p.price ? "not found" : large && W >= 330 ? p.model : p.shop, 13, W4.Normal, K.soft)),
          Spacer(M.width(8)), Column({ horizontalAlignment: Alignment.End, verticalArrangement: Arrangement.spacedBy(4) }, price, say(low + (large && W >= 330 && over > 5 ? " +" + over + "%" : ""), 13, W4.Normal, K.soft))]
        : pitch > 34
          ? [Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, Row(M.fillMaxWidth(), say(p.name, 15, W4.SemiBold, K.ink, M.weight(1)), price), say(low, 13, W4.Normal, K.soft))]
          : [say(p.name, 15, W4.SemiBold, K.ink, M.weight(1)), price];
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(openUrl(p.url)), { verticalAlignment: Alignment.CenterVertically }, ...words);
    };
    // The picture takes what the rows leave, within limits
    const headH = total ? 34 * ctx.fontScale + 8 : 0, rowsH = n * pitch * Math.min(ctx.fontScale, 1.2);
    const picH = wide ? Math.min(H - 2 * E - (H < 160 ? 0 : 44), (W * 0.42 - E) * 104 / 180) : small ? Math.max(44, (H - 2 * E) * 0.34) : Math.max(84, Math.min(W * 0.6, H - 2 * E - headH - 12 - rowsH));
    const picW = Math.min(picH * 180 / 104, wide ? W * 0.4 - E : W - 2 * E - (large ? 112 : 0)), pic = axolotl(picW, picW * 104 / 180, parts);
    const room = wide ? H - 24 : H - 2 * E - headH - picW * 104 / 180 - 12, k = Math.min(Math.max(1, n), fits(room, pitch, ctx));
    const names = (from, end) => Column(M.weight(1).height(picW * 104 / 180), { verticalArrangement: Arrangement.SpaceEvenly, horizontalAlignment: end ? Alignment.End : Alignment.Start }, parts.slice(from, from + 3).map(p => say(p.name, 13, W4.SemiBold, near(p) ? K.lit : K.soft)));
    const scene = large && n ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(6), verticalAlignment: Alignment.CenterVertically }, names(0, true), pic, names(3, false)) : Box(M.fillMaxWidth(), { contentAlignment: Alignment.Center }, pic);
    const list = m => n ? LazyColumn(m, itemsIndexed(parts, { key: (i, p) => p.name }, row))
      : Column(m, { verticalArrangement: Arrangement.Center }, say(verdict, 20, W4.Bold, K.ink), Spacer(M.height(4)), say(s.at ? "Next try soon" : "Prices soon", 13, W4.Normal, K.soft));
    return Surface({ color: K.ground, contentColor: K.ink }, wide
      ? Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { horizontalArrangement: Arrangement.spacedBy(12), verticalAlignment: Alignment.CenterVertically },
        Column(M.width(picW), { horizontalAlignment: Alignment.CenterHorizontally }, pic, n && H >= 150 ? [Spacer(M.height(8)), say(old ? ago : whole ? (parts.every(p => p.dated) ? "" : "~") + euro(sum) : verdict, 20, W4.Bold, K.ink)] : null), list(M.weight(1).fillMaxHeight()))
      : Column(M.fillMaxSize().padding(E), total ? [total, Spacer(M.height(8))] : null, scene, Spacer(M.height(12)), old && !large ? say(ago, 13, W4.Normal, K.soft) : null, list(M.weight(1).fillMaxWidth())));
  },
};
