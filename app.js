(() => {
  const S = window.SITE, $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  /* ---------- the wash: pre-rendered frames played by scroll and drag ---------- */
  const PH = [["turn", 0, .16], ["foam", .16, .42], ["rinse", .42, .8], ["shine", .8, 1]];   // sequence, start and end of the scroll
  const COUNT = { turn: 143, foam: 95, rinse: 72, shine: 71 }, REST = 48;                      // REST: angle the car waits at before a drag
  const cv = $("#car"), cx = cv.getContext("2d", { alpha: false }), sec = $("#wash"), lines = $$(".line"), steps = $$(".steps button"), top = $(".top");
  const url = (k, i) => `frames/${k}/${String(i).padStart(3, "0")}.webp?v=4`;
  let shown = "", target = 0, now = -1, turn = REST, held = null, dirty = true, phase = -1;

  // Files are fetched once and kept small. Only the frames around the current position are unpacked, off the main thread, so scrolling never waits for a picture.
  const files = {}, live = new Map(), busy = new Set(), KEEP = 44; for (const k in COUNT) files[k] = Array(COUNT[k]).fill(null);
  const queue = [["turn", REST]]; for (const st of Math.min(innerWidth, innerHeight) < 600 ? [24, 12, 6, 2] : [24, 12, 6, 3, 1]) for (const [k] of PH) for (let i = 0; i < COUNT[k]; i++) if (i % st === 0 || i === COUNT[k] - 1) queue.push([k, i, st]);
  const asked = new Set(); let at = 0;
  const pump = async () => { while (at < queue.length) { // inside each pass, the step the visitor is looking at comes first
    const here = PH[Math.max(0, phase)][0], j = queue.findIndex((q, n) => n >= at && q[2] === queue[at][2] && q[0] === here); if (j > at) queue.splice(at, 0, ...queue.splice(j, 1));
    const [k, i] = queue[at++], id = k + i; if (asked.has(id)) continue; asked.add(id); try { const r = await fetch(url(k, i)); if (r.ok) { files[k][i] = await r.blob(); want(); } } catch {} } };
  const unpack = async (k, i) => { const id = k + "/" + i; if (live.has(id)) { const b = live.get(id); live.delete(id); live.set(id, b); return; } if (busy.has(id) || busy.size > 1 || !files[k][i]) return; busy.add(id);
    try { const b = await createImageBitmap(files[k][i]); live.set(id, b); while (live.size > KEEP) { const [old, x] = live.entries().next().value; live.delete(old); x.close(); } dirty = true; } catch { files[k][i] = null; } busy.delete(id); want(); };
  let aim = [["turn", REST]]; const want = () => { for (const [k, i] of aim) { let f = i; if (!files[k][f]) { f = -1; for (let d = 1; d < COUNT[k]; d++) { if (files[k][i - d]) { f = i - d; break; } if (files[k][i + d]) { f = i + d; break; } } } if (f >= 0) unpack(k, f); } };
  const near = (k, i) => { for (let d = 0; d < COUNT[k]; d++) for (const n of [i - d, i + d]) { const b = live.get(k + "/" + n); if (b) return b; } return null; };

  const size = () => { const d = Math.min(devicePixelRatio || 1, 2, 960 / Math.max(1, cv.clientWidth)); shown = ""; cv.width = Math.round(cv.clientWidth * d); cv.height = Math.round(cv.clientHeight * d); dirty = true; };
  const box = (W, H) => { const tall = W / H < 1.1, w = tall ? W * 1.16 : Math.max(W, H * 16 / 9), h = w * 9 / 16; return [tall, w, h, (W - w) / 2, tall ? H * .41 - h / 2 : (H - h) / 2 - H * .09]; };
  const paint = (im, a) => {
    if (!im || a <= 0) return; const W = cv.width, H = cv.height, [tall, w, h] = box(W, H); cx.globalAlpha = a;
    cx.drawImage(im, (W - w) / 2, tall ? H * .41 - h / 2 : (H - h) / 2 - H * .09, w, h); cx.globalAlpha = 1;
    if (tall) { const y = H * .41 - h / 2; for (const [p, q] of [[y - 1, y + h * .16], [y + h + 1, y + h * .84]]) { const g = cx.createLinearGradient(0, p, 0, q); g.addColorStop(0, "#0d0e10"); g.addColorStop(1, "#0d0e1000"); cx.fillStyle = g; cx.fillRect(0, Math.min(p, q), W, Math.abs(q - p)); } }
  };
  const which = (n, p) => { const [k, a, b] = PH[n], t = clamp((p - a) / (b - a)); if (n === 0) { const u = clamp((t - .35) / .6), e = u * u * (3 - 2 * u); return [k, turn + (COUNT.turn - 1 - turn) * e]; } return [k, clamp(t / .97) * (COUNT[k] - 1)]; };
  // live water and foam: particles that keep falling on the spot the rendered wash has reached, also when the page stands still
  const spray = (() => {
    const el = $("#spray"), g = el.getContext("2d"), N = innerWidth < 700 ? 220 : 380, ps = Array.from({ length: N }, () => ({ u: Math.random(), jet: Math.random() * 7 | 0, off: (Math.random() + Math.random() - 1) * .034, v: .8 + Math.random() * .5, z: Math.random(), a: 0, vx: 0, vy: 0, x: 0, y: 0, hit: false })); let rows = null, kind = "", power = 0, goal = 0, drawn = false;
    const aim = (k, f, t) => { const set = window.SPRAY && SPRAY[k]; goal = 0; if (!set) return; const i = clamp(Math.floor(f), 0, set.length - 1), A = set[i], B = set[Math.min(i + 1, set.length - 1)] || A; if (!A) return; if (kind !== k) { kind = k; power = 0; } rows = A.map((q, j) => q.map((v, m) => v + (B[j][m] - v) * (f - i))); goal = Math.min(1, t * 14, (1 - t) * 10); };
    const step = dt => { if (calm) return; power += (goal - power) * Math.min(1, dt / 160); if (power < .02 || !rows) { if (drawn) { g.clearRect(0, 0, el.width, el.height); drawn = false; } return; }
      const d = Math.min(1.5, 800 / Math.max(1, el.clientWidth), devicePixelRatio || 1), W = Math.round(el.clientWidth * d), H = Math.round(el.clientHeight * d); if (el.width !== W || el.height !== H) { el.width = W; el.height = H; } g.clearRect(0, 0, W, H); drawn = true;
      const [tall, w, h, X, Y] = box(W, H), s = dt / 1000, water = kind === "rinse"; g.lineCap = water ? "butt" : "round";
      const bins = [[], [], []];
      for (const p of ps) { const q = rows[p.jet];
        if (!p.hit) { p.u += s * p.v * (water ? 1.7 : 1.25); const u = p.u, spread = water ? .5 + u * .6 : .15 + u * 1.5; p.x = q[0] + (q[2] - q[0]) * u + p.off * spread; p.y = q[1] + (q[3] - q[1]) * u; if (u >= 1) { p.hit = true; p.a = 0; p.vx = (Math.random() - .5) * (water ? .16 : .07); p.vy = water ? -.05 - Math.random() * .16 : -.02 - Math.random() * .04; } }
        else { p.a += s * (water ? 3.4 : 2.4); p.vy += s * (water ? .95 : .12); p.x += p.vx * s; p.y += p.vy * s; if (p.a >= 1) { p.hit = false; p.u = Math.random() * .15; p.jet = Math.random() * 7 | 0; p.off = (Math.random() + Math.random() - 1) * .034; } }
        bins[p.z < .4 ? 0 : p.z < .8 ? 1 : 2].push(p); }
      bins.forEach((b, i) => { g.beginPath(); const lw = w / 960 * (water ? [.9, 1.4, 2.1] : [1.3, 2.1, 3])[i]; for (const p of b) { if (tall && p.y < .1) continue; const x = X + p.x * w, y = Y + p.y * h; if (!p.hit) { const q = rows[p.jet], L = (.035 + .035 * p.z) * (water ? 1 : .7); g.moveTo(x, y); g.lineTo(x - (q[2] - q[0]) * L * w, y - (q[3] - q[1]) * L * h); } else { const e = lw * (water ? .8 : .9) * (1 - p.a); g.moveTo(x, y); g.lineTo(x + p.vx * e * 9, y + p.vy * e * 9 + .3); } }
        g.strokeStyle = water ? `rgba(226,236,242,${[.3, .42, .55][i] * power})` : `rgba(250,251,252,${[.28, .4, .5][i] * power})`; g.lineWidth = lw; g.stroke(); });
    }; return { aim, step };
  })();
  let was = 0, posWas = 0;
  const draw = p => {
    const n = p >= 1 ? 3 : PH.findIndex(x => p < x[2]), B = .012, [K, pos] = which(n, p), one = [K, Math.floor(pos)], mix = n < 3 && PH[n][2] - p < B ? 1 - (PH[n][2] - p) / B : 0;
    const dir = p >= was ? 1 : -1; was = p; aim = [one]; for (let d = 1; d < 13; d++) for (const q of d < 5 ? [d * dir, -d * dir] : [d * dir]) { const f = one[1] + q, m = n + dir; if (f >= 0 && f < COUNT[one[0]]) aim.push([one[0], f]); else if (m >= 0 && m < 4 && f * dir > 0) aim.push([PH[m][0], dir > 0 ? f - COUNT[one[0]] : COUNT[PH[m][0]] + f]); } want();
    const A = near(...one), N = live.get(K + "/" + (one[1] + 1)), slow = Math.abs(pos - posWas) < .7, sub = slow && N && live.has(K + "/" + one[1]) ? pos - one[1] : 0, Z = mix ? near(PH[n + 1][0], 0) : null, id = [...live].reduce((o, [k, b]) => b === A ? k + o : b === Z ? o + k : o, "|") + mix.toFixed(2) + sub.toFixed(1);
    if (A && id !== shown) { shown = id; cx.fillStyle = "#0d0e10"; cx.fillRect(0, 0, cv.width, cv.height); paint(A, 1); paint(N, sub); paint(Z, mix); }
    posWas = pos;
    spray.aim(K, K === "rinse" ? pos : pos * 47 / (COUNT.foam - 1), clamp((p - PH[n][1]) / (PH[n][2] - PH[n][1])));
    if (n !== phase) { phase = n; lines.forEach((l, i) => l.classList.toggle("on", i === n)); steps.forEach((s, i) => i === n ? s.setAttribute("aria-current", "step") : s.removeAttribute("aria-current")); cv.classList.toggle("fixed", n > 0); }
  };
  const read = () => { const r = sec.getBoundingClientRect(); target = clamp(-r.top / (r.height - innerHeight)); top.classList.toggle("solid", r.bottom < 80); };
  let tick = 0; const loop = T => { const d = target - now, dt = Math.min(60, T - tick || 16); tick = T; if (now < 0 || calm || Math.abs(d) < .0004) { if (now !== target) { now = target; dirty = true; } } else { now += d * (1 - Math.exp(-dt / 190)); dirty = true; } if (dirty) { dirty = false; draw(now); } if (target < 1 || now < 1) spray.step(dt); requestAnimationFrame(loop); };
  addEventListener("scroll", read, { passive: true }); addEventListener("resize", () => { size(); read(); });
  steps.forEach((b, i) => b.addEventListener("click", () => { const r = sec.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * (i ? PH[i][1] + (PH[i][2] - PH[i][1]) * (i === 3 ? .5 : .62) : 0), behavior: calm ? "auto" : "smooth" }); }));
  cv.addEventListener("pointerdown", e => { if (phase !== 0) return; held = { x: e.clientX, t: turn }; cv.setPointerCapture(e.pointerId); cv.classList.add("held"); });
  cv.addEventListener("pointermove", e => { if (!held) return; turn = clamp(held.t - (e.clientX - held.x) / Math.max(420, innerWidth * .6) * COUNT.turn, 0, COUNT.turn - 1); dirty = true; });
  for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, () => { held = null; cv.classList.remove("held"); });
  size(); read(); requestAnimationFrame(loop); for (let i = 0; i < 6; i++) pump();

  /* ---------- wipe the mud off ---------- */
  const mud = $("#mud"), mx = mud.getContext("2d"), again = $(".again"), dirt = new Image(); let last = null, strokes = 0;
  const GX = 32, GY = 18; let grid = new Uint8Array(GX * GY), path = [], sprite = null;
  const cover = () => { const d = Math.min(devicePixelRatio || 1, 2, 1920 / Math.max(1, mud.clientWidth)), W = mud.width = Math.round(mud.clientWidth * d), H = mud.height = Math.round(mud.clientHeight * d); grid.fill(0); path = []; last = null; if (!dirt.naturalWidth) return; const s = Math.max(W / dirt.naturalWidth, H / dirt.naturalHeight), w = dirt.naturalWidth * s, h = dirt.naturalHeight * s; mx.imageSmoothingQuality = "high"; mx.globalCompositeOperation = "source-over"; mx.drawImage(dirt, (W - w) / 2, (H - h) / 2, w, h); again.hidden = true; mud.style.opacity = 1;
    const R = Math.round(Math.max(30, mud.clientWidth * .042) * d); sprite = document.createElement("canvas"); sprite.width = sprite.height = 2 * R; const c = sprite.getContext("2d"), g = c.createRadialGradient(R, R, 0, R, R, R); g.addColorStop(0, "rgba(0,0,0,.75)"); g.addColorStop(.65, "rgba(0,0,0,.5)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 2 * R, 2 * R); };
  const rub = (a, b) => { const R = sprite.width / 2, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (R * .25))); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; mx.drawImage(sprite, x - R, y - R); const q = R * .6, X = GX / mud.width, Y = GY / mud.height; for (let u = Math.max(0, Math.floor((x - q) * X)); u <= Math.min(GX - 1, (x + q) * X); u++) for (let v = Math.max(0, Math.floor((y - q) * Y)); v <= Math.min(GY - 1, (y + q) * Y); v++) grid[v * GX + u] = 1; } };
  let due = false; const flush = () => { due = false; if (!sprite || path.length < 2) return; mx.globalCompositeOperation = "destination-out"; for (let i = 1; i < path.length; i++) if (path[i] && path[i - 1]) rub(path[i - 1], path[i]); path = [path[path.length - 1]]; if (++strokes > 12) again.hidden = false; if (grid.reduce((x, y) => x + y) > GX * GY * .8) { mud.style.transition = "opacity .5s"; mud.style.opacity = 0; } };
  const add = p => { path.push(p); if (!due) { due = true; requestAnimationFrame(flush); } };
  const spot = e => { const r = mud.getBoundingClientRect(); return { x: (e.clientX - r.left) * mud.width / r.width, y: (e.clientY - r.top) * mud.height / r.height }; };
  mud.addEventListener("pointermove", e => { if (e.pointerType !== "mouse" && !last) return; last = spot(e); add(last); });
  for (const c of [mud, cv]) c.addEventListener("mousedown", e => e.preventDefault());
  mud.addEventListener("pointerdown", e => { last = spot(e); add(last); add(last); }); for (const ev of ["pointerleave", "pointerup", "pointercancel"]) mud.addEventListener(ev, e => { if (ev === "pointerleave" || e.pointerType !== "mouse") { last = null; path.push(null); } });
  again.addEventListener("click", () => { strokes = 0; mud.style.transition = ""; cover(); }); dirt.onload = () => dirt.decode().then(cover, cover); new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); dirt.src = "img/dirty.webp?v=4"; } }, { rootMargin: "250% 0px" }).observe(mud); let mw = innerWidth; addEventListener("resize", () => { if (innerWidth !== mw) { mw = innerWidth; strokes = 0; cover(); } });

  /* ---------- booking ---------- */
  const money = n => `${S.currency} ${n.toLocaleString("en")}`, long = m => m < 60 ? `${m} min` : `${m / 60} hours`, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  $("#washes").innerHTML = S.washes.map(w => `<label class="opt"><input type="radio" name="wash" value="${esc(w.id)}"${w.id === S.chosen ? " checked" : ""}><b>${esc(w.name)}</b><i>${esc(money(w.price))}</i><span>${esc(w.what)}</span><small>${long(w.mins)}</small></label>`).join("");
  const slots = (d, mins) => { const out = [], n = new Date(); for (let m = S.open.from * 60; m + mins <= S.open.to * 60; m += 30) { const t = new Date(d); t.setHours(0, m, 0, 0); if (t - n > 30 * 6e4) out.push(t); } return out; };
  const wash = () => S.washes.find(w => w.id === $("[name=wash]:checked").value), clock = t => t.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
  const days = []; for (let i = 0; days.length < 6 && i < 21; i++) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); if (!S.open.closed.includes(d.getDay()) && slots(d, Math.max(...S.washes.map(w => w.mins))).length) days.push(d); }
  $("#days").innerHTML = days.map((d, i) => `<label class="day"><input type="radio" name="day" value="${i}"${i ? "" : " checked"} aria-label="${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}">${d.toLocaleDateString("en-GB", { weekday: "short" })}<b>${d.getDate()}</b></label>`).join("");
  const fill = () => { const s = $("#time"), old = s.value, list = slots(days[+$("[name=day]:checked").value], wash().mins); s.innerHTML = list.map(t => `<option value="${t.getHours() * 60 + t.getMinutes()}">${clock(t)}</option>`).join(""); if ([...s.options].some(o => o.value === old)) s.value = old; $("#go").textContent = `Book ${wash().name}, ${money(wash().price)}`; };
  $("#form").addEventListener("change", fill); fill();
  const via = S.whatsapp ? "WhatsApp" : "email"; $("#note").textContent = `This opens ${S.whatsapp ? "WhatsApp" : "your email app"} with the booking written for you. Press send to finish.`;
  let text = "";
  const open = href => { $("#resend").href = href; if (S.whatsapp) window.open(href, "_blank", "noopener"); else location.href = href; };
  $("#form").addEventListener("submit", e => {
    e.preventDefault(); const bad = ["#time", "#name", "#plate"].map(q => $(q)).filter(f => { const b = !f.value.trim(); f.setAttribute("aria-invalid", b); return b; });
    if (bad.length) { $("#err").textContent = bad.length > 1 ? "Fill in the marked boxes so we know who is coming." : bad[0].id === "name" ? "Add your name." : bad[0].id === "plate" ? "Add your car or number plate." : "Pick a time."; bad[0].focus(); return; }
    $("#err").textContent = ""; const w = wash(), d = new Date(days[+$("[name=day]:checked").value]); d.setMinutes(+$("#time").value);
    const when = `${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} at ${clock(d)}`; text = `Hello ${S.name}, I'd like to book a wash.\n\nWash: ${w.name} (${money(w.price)})\nWhen: ${when}\nName: ${$("#name").value.trim()}\nCar: ${$("#plate").value.trim()}`;
    open(S.whatsapp ? `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(text)}` : `mailto:${S.email}?subject=${encodeURIComponent(`Booking: ${w.name}, ${when}`)}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`);
    $("#sum").textContent = `${w.name}, ${when}.`; $("#how").textContent = `Your ${via} should be open with the booking written out. Press send and we'll reply to confirm. If nothing opened, copy the details and send them to ${S.whatsapp ? "+" + S.whatsapp : S.email}.`; $("#form").hidden = true; $("#done").hidden = false; $("#done").focus();
  });
  $("#back").addEventListener("click", () => { $("#done").hidden = true; $("#form").hidden = false; $("#name").focus(); });
  $("#copy").addEventListener("click", async e => { try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied"; } catch { e.target.textContent = "Couldn't copy"; } setTimeout(() => e.target.textContent = "Copy the details", 2000); });
  $("#hours").textContent = `Open ${S.hours}.`; const m = $("#mail"); m.textContent = S.email; m.href = "mailto:" + S.email;
  $("#made").innerHTML = (S.demo ? "Rinsewell is a demo, not a real car wash. The prices are examples. " : "") + `Website by ${esc(S.maker.name)}: <a href="mailto:${esc(S.maker.email)}">${esc(S.maker.email)}</a>`;
})();
