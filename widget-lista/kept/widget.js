// Mi lista: the person types things in, ticks them, sets how many, and removes what is done.
const M = Modifier, P = ColorProvider;
const K = { ground: P("#F3D350", "#2F2601"), ink: P("#261F01", "#F7F2DF"), soft: P("#564802", "#C4BDA1"), box: P("#E6C103", "#403400"), line: P("#9B862E", "#7B7455"), accent: P("#564700", "#E2C65B"), onAccent: P("#FFFFFF", "#2F2601"), track: P("#C8AD3F", "#5F5736") };
const middle = { verticalAlignment: Alignment.CenterVertically };
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const quiet = (text, onClick, size = 15, ink = K.ink, side = 12) => OutlinedButton(M.height(32), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: ink }), contentPadding: PaddingValues({ horizontal: side }) }, say(text, size, FontWeight.Medium));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const tick = (done, says) => Box((done ? M.size(22).background(K.accent, CircleShape) : M.size(22).border(2, K.soft, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: K.onAccent, bold: true }) : null);
const tag = (text, width, lit) => Box(M.width(width).heightIn({ min: 30 }).background(lit ? K.accent : K.box, RoundedCornerShape(10)), { contentAlignment: Alignment.Center }, say(text, 15, FontWeight.Bold, lit ? K.onAccent : K.ink));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const isFull = s => s.items.length >= 90 || unescape(encodeURIComponent(JSON.stringify(s))).length > 58000; // UTF-8 bytes
const change = (ctx, id, f) => { ctx.state.items = ctx.state.items.map(i => (i.id === id ? { ...i, ...f(i) } : i)); };

widget = {
  // items: {id, name, url, n, done}. removed: what the last clean-up took out, for Undo
  initialState: { items: [], next: 1, removed: [] },
  leftOut: { small: ["more", "less"], tall: ["more", "less"] },
  actions: {
    add(ctx, a) {
      if (isFull(ctx.state)) throw new Error("full");
      const url = a.text.split(/\s+/).find(w => /^https:\/\//i.test(w)) ?? null, name = a.text.replace(url ?? "", "").trim() || url.slice(8);
      ctx.state.items = [{ id: ctx.state.next++, name, url, n: 1, done: false }, ...ctx.state.items];
      ctx.state.removed = [];
    },
    toggle(ctx, a) { change(ctx, a.id, i => ({ done: !i.done })); },
    more(ctx, a) { change(ctx, a.id, i => ({ n: Math.min(99, i.n + 1) })); },
    less(ctx, a) { change(ctx, a.id, i => ({ n: Math.max(1, i.n - 1) })); },
    clean(ctx) { ctx.state.removed = ctx.state.items.filter(i => i.done); ctx.state.items = ctx.state.items.filter(i => !i.done); },
    undo(ctx) { ctx.state.items = [...ctx.state.items, ...ctx.state.removed].sort((a, b) => b.id - a.id); ctx.state.removed = []; },
  },
  render(ctx) {
    const s = ctx.state, W = ctx.width, H = ctx.height, E = edge(ctx), wide = W >= 250, high = H >= 280, flat = wide && H < 160;
    const all = s.items, done = all.filter(i => i.done).length, left = all.length - done, full = isFull(s), scale = Math.min(ctx.fontScale, 1.3);
    const add = disc("add", full ? "Lista llena" : "Añadir", action("add"), K.accent, K.onAccent, M, 40, !full);
    const words = left === 1 ? (wide ? "pendiente" : "queda") : wide ? "pendientes" : "quedan";
    const number = say(left, 28, FontWeight.Bold, K.ink), noun = say(full ? "Llena" : words, wide ? 15 : 13, FontWeight.Normal, K.soft);
    const title = !all.length ? say("Mi lista", W < 180 ? 20 : 28, FontWeight.Bold, K.ink, M.weight(1), { maxLines: 2 })
      : wide ? Row(M.weight(1), { ...middle, horizontalArrangement: Arrangement.spacedBy(6) }, number, noun, W >= 340 && done ? say("· " + done + (done === 1 ? " hecha" : " hechas"), 15, FontWeight.Normal, K.soft) : null)
      : Column(M.weight(1), number, noun);
    const bar = high ? LinearProgressIndicator(M.fillMaxWidth().height(8), { progress: all.length ? done / all.length : 0, color: K.accent, trackColor: K.track }) : null;

    const room = flat ? H - 24 : H - E - 52 - 8 - 8 - (high ? 20 : 0), k = fits(room, 44, ctx);
    const row = (at, i) => {
      const where = i.name + ", " + (at + 1) + " de " + all.length;
      const name = say(i.name, 15, FontWeight.Medium, i.done ? K.soft : K.ink, M.weight(1), { maxLines: 2, textDecoration: i.done ? TextDecoration.LineThrough : TextDecoration.None });
      const mark = tick(i.done, (i.done ? "Hecho, " : "Pendiente, ") + (at + 1) + " de " + all.length), flip = action("toggle", { id: i.id });
      const main = i.url
        ? Row(M.weight(1).fillMaxHeight(), middle, Box(M.width(34).fillMaxHeight().toggleable(i.done, flip), { contentAlignment: Alignment.CenterStart }, mark), Box(M.weight(1).fillMaxHeight().clickable(openUrl(i.url)), { contentAlignment: Alignment.CenterStart }, say(i.name, 15, FontWeight.Medium, i.done ? K.soft : K.ink, M, { maxLines: 2, textDecoration: TextDecoration.Underline })))
        : Row(M.weight(1).fillMaxHeight().toggleable(i.done, flip), { ...middle, horizontalArrangement: Arrangement.spacedBy(wide ? 12 : 8) }, mark, name);
      const step = (icon, says, act, on) => IconButton(M.size(32), { onClick: action(act, { id: i.id }), enabled: on }, Icon(icon, M.size(20), { bold: true, tint: on ? K.ink : K.soft, contentDescription: says + where }));
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), middle, main,
        wide ? [step("minus", "Menos, ", "less", i.n > 1), tag(i.n, 32 * scale, !i.done), step("add", "Más, ", "more", i.n < 99)] : i.n > 1 ? tag(i.n, 30 * scale, !i.done) : null);
    };
    const foot = done ? quiet(wide || W > 169 ? "Quitar hechas" : "Quitar", action("clean")) : s.removed.length ? quiet("Deshacer", action("undo")) : null;
    const body = all.length
      ? LazyColumn(M.weight(1), itemsIndexed(all, { key: (at, i) => i.id }, row), foot ? item({ key: "foot" }, Box(M.fillMaxWidth().fillParentMaxHeight(1 / k), { contentAlignment: Alignment.CenterStart }, foot)) : null)
      : Column(M.weight(1).fillMaxSize().background(K.accent, RoundedCornerShape(16)).padding(8), { verticalArrangement: Arrangement.Center, horizontalAlignment: Alignment.CenterHorizontally },
        high || !s.removed.length ? say("Lista vacía", 15, FontWeight.SemiBold, K.onAccent, M, { maxLines: 2, textAlign: TextAlign.Center }) : null,
        wide && (high || !s.removed.length) ? [Spacer(M.height(4)), say("Lo nuevo sale arriba", 15, FontWeight.Normal, K.onAccent)] : null,
        high ? Column(M.weight(1).padding({ horizontal: 12, vertical: 8 }), Array.from({ length: Math.max(2, Math.floor((H - 180) / 64)) }, (_, n) => // a drawn checklist
          Row(M.weight(1).fillMaxWidth(), { ...middle, horizontalArrangement: Arrangement.spacedBy(12) }, Icon(n ? "circle" : "checkCircleFilled", M.size(20), { tint: K.onAccent }), Box(M.weight(1).height(10).background(K.onAccent, CircleShape))))) : null,
        s.removed.length ? quiet("Deshacer", action("undo"), wide ? 15 : 13, K.onAccent, 8) : null);
    return MaterialTheme({ colorScheme: { primary: K.accent, onPrimary: K.onAccent } }, Surface({ color: K.ground, contentColor: K.ink },
      flat ? Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { ...middle, horizontalArrangement: Arrangement.spacedBy(8) }, body, add)
        : Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: all.length ? 8 : E }), Row(M.fillMaxWidth().heightIn({ min: 52 }), { verticalAlignment: Alignment.Top }, title, add), Spacer(M.height(8)), bar ? [bar, Spacer(M.height(12))] : null, body)));
  },
};
