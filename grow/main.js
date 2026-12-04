"use strict";

(function () {
  const E = window.GrowEngine;
  const Econ = window.GrowEconomy;
  const LEVELS = window.GROW_LEVELS.map(function (def) { return E.prepare(def); });
  const SAVE_KEY = "grow.save.v1";
  const DIRS = ["N", "E", "S", "W"];
  const DIR_NAME = { N: "North", E: "East", S: "South", W: "West" };

  const $ = function (id) { return document.getElementById(id); };
  let save = loadSave();
  let screen = "title";
  let index = 0;
  let attempt = null;
  let selectedDir = null;
  let armed = { undo: false, shield: false, moonpass: false };
  let anim = null;
  let floats = [];
  let raf = 0;
  let sheetKind = null;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function loadSave() {
    const base = Econ.defaultSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      const data = JSON.parse(raw);
      if (!data || data.v !== 1) return base;
      ["credits", "softCap", "lastTick", "mute", "coached", "regionClaimed"].forEach(function (k) {
        if (data[k] != null) base[k] = data[k];
      });
      base.cleared = Object.assign({}, data.cleared || {});
      base.dewFound = Object.assign({}, data.dewFound || {});
      base.perks = Object.assign(base.perks, data.perks || {});
      base.unlocked = Object.assign(base.unlocked, data.unlocked || {});
    } catch (err) { /* keep a fresh garden */ }
    Econ.reconcile(base);
    return base;
  }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (err) { /* private mode */ }
  }

  function say(text) { $("live").textContent = text; }

  function level() { return LEVELS[index]; }

  function isOpen(i) {
    if (i <= 0) return true;
    return !!save.cleared[LEVELS[i - 1].id];
  }

  function posOf(lv, state) {
    let mask = 0;
    for (let i = 0; i < lv.targets.length; i++) {
      const t = lv.targets[i];
      if (state.filled[t.x + "," + t.y]) mask |= 1 << t.idx;
    }
    const tip = state.vine[state.vine.length - 1];
    return { mask: mask, x: tip.x, y: tip.y, pulse: state.pulse };
  }

  function fresh(lv, undos) {
    const s = lv.start;
    const filled = {};
    filled[s.x + "," + s.y] = true;
    return { vine: [{ x: s.x, y: s.y }], filled: filled, runners: [], pulse: 0, undosLeft: undos, history: [] };
  }

  function spentMap(lv) {
    const map = {};
    (lv.bonuses || []).forEach(function (b) {
      if (b.kind === "dew" && save.dewFound[lv.id + ":" + b.x + "," + b.y]) map[b.x + "," + b.y] = true;
    });
    return map;
  }

  function previewNow() {
    if (!attempt || !selectedDir || attempt.status !== "play") return null;
    return E.preview(level(), posOf(level(), attempt.state), selectedDir);
  }

  function show(name) {
    screen = name;
    ["title", "region", "prepare", "play"].forEach(function (n) {
      $("screen-" + n).hidden = n !== name;
    });
    const back = name !== "title";
    $("nav-back").hidden = !back;
    $("home-link").hidden = back;
    if (name === "title") $("chrome-title").textContent = "Grow";
    if (name === "region") paintRegion();
    if (name === "prepare") paintPrepare();
    if (name === "play") {
      $("chrome-title").textContent = level().name;
      updatePlay();
      kick();
      requestAnimationFrame(sizeBoard);
    }
    updatePill();
  }

  function fmt(ms) {
    const s = Math.ceil(ms / 1000);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function updatePill() {
    Econ.reconcile(save);
    $("credit-count").textContent = String(save.credits);
    const wait = Econ.msToNext(save);
    $("credit-timer").textContent = wait ? fmt(wait) : "full";
    $("credit-pill").setAttribute("aria-label", save.credits + " credits" + (wait ? ", next in " + fmt(wait) : ", garden full"));
    $("mute").textContent = save.mute ? "Muted" : "Sound";
    $("mute").setAttribute("aria-pressed", save.mute ? "true" : "false");
    window.GrowAudio.setMuted(!!save.mute);
  }

  function lawLine(lv) {
    if (lv.cadence.length === 1) {
      return lv.id === "vine-1" ? "Young shoot · steps of 1" : "Steps of 1, bed by bed";
    }
    return "Step, step, stretch";
  }

  function paintRegion() {
    $("region-banner").hidden = !save.regionClaimed;
    const list = $("level-list");
    list.innerHTML = "";
    LEVELS.forEach(function (lv, i) {
      const open = isOpen(i);
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-btn" + (save.cleared[lv.id] ? " done" : "");
      btn.disabled = !open;
      const left = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = lv.name;
      const meta = document.createElement("span");
      meta.textContent = open ? (lv.cost + (lv.cost === 1 ? " credit" : " credits")) : "Closed bud";
      left.appendChild(name);
      left.appendChild(meta);
      btn.appendChild(left);
      const mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = save.cleared[lv.id] ? "In bloom" : (open ? "Open" : "");
      btn.appendChild(mark);
      btn.addEventListener("click", function () {
        index = i;
        armed = { undo: false, shield: false, moonpass: false };
        window.GrowAudio.ui();
        show("prepare");
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function bonusWords(lv) {
    const kinds = [];
    (lv.bonuses || []).forEach(function (b) {
      if (kinds.indexOf(b.kind) < 0) kinds.push(b.kind);
    });
    return kinds.map(function (k) {
      if (k === "dew") return "Dew";
      if (k === "branch") return "Blossom";
      return "Sunseed";
    }).join(" · ");
  }

  function paintPrepare() {
    const lv = level();
    const first = !save.cleared[lv.id];
    $("prep-index").textContent = "Bed " + (index + 1) + " of " + LEVELS.length;
    $("prep-name").textContent = lv.name;
    $("chrome-title").textContent = lv.name;
    $("prep-blurb").textContent = lv.blurb;
    const facts = $("prep-facts");
    facts.innerHTML = "";
    [
      lv.cost + (first ? " credits" : " to retry"),
      first ? "+" + lv.reward + " on the first bloom" : "A bloom returns the cost",
      lawLine(lv),
      bonusWords(lv),
    ].forEach(function (text) {
      if (!text) return;
      const span = document.createElement("span");
      span.className = "fact";
      span.textContent = text;
      facts.appendChild(span);
    });
    const arms = $("prep-arms");
    arms.innerHTML = "";
    addSwitch(arms, "undo", "Second Chance", "Extra undo", save.perks.secondChance);
    addSwitch(arms, "shield", "Barkshield", "Catch one break", save.perks.barkshield);
    addSwitch(arms, "moonpass", "Moonpass", "This attempt is free", save.perks.moonpass);
    const wait = $("prep-wait");
    Econ.reconcile(save);
    const free = armed.moonpass && save.perks.moonpass > 0;
    const afford = free || save.credits >= lv.cost;
    $("prep-start").disabled = !afford;
    $("prep-start").textContent = free ? "Begin free" : ("Begin · " + lv.cost);
    if (!afford) {
      const ms = Econ.msToNext(save);
      wait.textContent = "Next credit in " + (ms ? fmt(ms) : "a moment") + ". Pocket Dew can be used from the credit button.";
    } else if (save.credits >= save.softCap && !free) {
      wait.textContent = "The garden is full, so the clock is waiting. A Moonpass banks an attempt.";
    } else {
      wait.textContent = "Leave before the vine moves and the credits come back.";
    }
  }

  function addSwitch(parent, key, name, detail, count) {
    if (!count) return;
    const label = document.createElement("label");
    label.className = "switch";
    const text = document.createElement("span");
    text.innerHTML = "<strong>" + esc(name) + "</strong><br><span class='fine'>" + esc(detail) + " · " + count + " kept</span>";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!armed[key];
    input.addEventListener("change", function () {
      armed[key] = input.checked;
      paintPrepare();
    });
    label.appendChild(text);
    label.appendChild(input);
    parent.appendChild(label);
  }

  function begin() {
    const lv = level();
    Econ.reconcile(save);
    const usePass = !!(armed.moonpass && save.perks.moonpass > 0);
    if (!usePass && save.credits < lv.cost) {
      openPerks();
      return;
    }
    if (usePass) save.perks.moonpass -= 1;
    else Econ.spend(save, lv.cost);
    let broughtUndo = 0;
    let broughtShield = 0;
    if (armed.undo && save.perks.secondChance > 0) {
      save.perks.secondChance -= 1;
      broughtUndo = 1;
    }
    if (armed.shield && save.perks.barkshield > 0) {
      save.perks.barkshield -= 1;
      broughtShield = 1;
    }
    attempt = {
      index: index,
      moves: 0,
      status: "play",
      shield: broughtShield,
      broughtUndo: broughtUndo,
      broughtShield: broughtShield,
      usedMoonpass: usePass,
      costPaid: usePass ? 0 : lv.cost,
      refunded: false,
      hintDir: null,
      state: fresh(lv, 1 + broughtUndo),
    };
    selectedDir = null;
    floats = [];
    anim = null;
    persist();
    window.GrowAudio.resume();
    show("play");
    say(lv.name + ". Tap a direction to preview.");
  }

  function refundUnused() {
    if (!attempt || attempt.refunded) return;
    attempt.refunded = true;
    if (attempt.broughtUndo) {
      save.perks.secondChance += Math.max(0, attempt.state.undosLeft - 1);
    }
    if (attempt.broughtShield && attempt.shield > 0) save.perks.barkshield += 1;
  }

  function abortFree() {
    if (!attempt || attempt.refunded) return;
    if (attempt.usedMoonpass) save.perks.moonpass += 1;
    else save.credits += attempt.costPaid;
    if (attempt.broughtUndo) save.perks.secondChance += 1;
    if (attempt.broughtShield) save.perks.barkshield += 1;
    attempt.refunded = true;
  }

  function leavePlay() {
    if (!attempt) { show("region"); return; }
    if (attempt.moves === 0 && attempt.status === "play") {
      abortFree();
      persist();
      attempt = null;
      show("region");
      return;
    }
    if (attempt.status === "won") {
      attempt = null;
      show("region");
      return;
    }
    openSheet({
      title: "Leave this bed?",
      html: "<p>Spent credits stay spent. An unused shield or extra undo comes back.</p>",
      dismiss: true,
      actions: [
        { label: "Leave", primary: true, run: function () {
          refundUnused();
          persist();
          attempt = null;
          closeSheet();
          show("region");
        } },
        { label: "Keep growing", run: closeSheet },
      ],
    });
  }

  function busy() {
    return !!anim;
  }

  function updatePlay() {
    if (!attempt) return;
    const lv = level();
    const pulse = attempt.state.pulse;
    const beads = $("beads");
    beads.innerHTML = "";
    for (let i = 0; i < 4; i++) {
      const n = lv.cadence[(pulse + i) % lv.cadence.length];
      const bead = document.createElement("div");
      bead.className = "bead" + (i === 0 ? " now" : "");
      bead.textContent = String(n);
      if (i === 0) bead.setAttribute("aria-current", "true");
      beads.appendChild(bead);
    }
    $("law").textContent = lawLine(lv);
    $("btn-undo").textContent = "Undo · " + attempt.state.undosLeft;
    $("btn-undo").disabled = busy() || attempt.state.undosLeft <= 0 || !attempt.state.history.length || attempt.status === "won";
    const lanternOn = save.unlocked.lantern || save.perks.lantern > 0;
    $("btn-lantern").hidden = !lanternOn;
    $("btn-lantern").disabled = busy() || attempt.status !== "play" || save.perks.lantern < 1;
    $("btn-lantern").textContent = "Lantern · " + save.perks.lantern;
    $("shield-line").textContent = attempt.shield > 0 ? "Barkshield ready" : "";
    DIRS.forEach(function (d) {
      const btn = $("dir-" + d);
      btn.setAttribute("aria-pressed", selectedDir === d ? "true" : "false");
      btn.classList.toggle("hint", attempt.hintDir === d);
      btn.disabled = busy() || attempt.status !== "play";
    });
    const preview = previewNow();
    const grow = $("btn-grow");
    grow.classList.remove("danger", "warn", "bloom");
    if (!selectedDir || attempt.status !== "play" || busy()) {
      grow.disabled = true;
      grow.textContent = "Grow";
    } else if (!preview.ok) {
      grow.disabled = false;
      grow.textContent = "Breaks";
      grow.classList.add("danger");
    } else if (preview.win) {
      grow.disabled = false;
      grow.textContent = "Bloom";
      grow.classList.add("bloom");
    } else if (preview.deadEnd) {
      grow.disabled = false;
      grow.textContent = "Ends";
      grow.classList.add("warn");
    } else {
      grow.disabled = false;
      grow.textContent = "Grow";
    }
    $("note").textContent = noteFor(preview);
  }

  function noteFor(preview) {
    if (attempt && attempt.status !== "play") return $("note").textContent;
    if (!selectedDir) {
      return save.coached
        ? "Tap a direction. Then tap Grow."
        : "Tap a direction. The ghost vine is the exact reach. Then tap Grow.";
    }
    const name = DIR_NAME[selectedDir];
    if (!preview) return name;
    if (!preview.ok) {
      if (preview.fail === "stone") return name + " meets iron. The vine would break.";
      if (preview.fail === "vine") return "The vine is already on that bed.";
      return name + " leaves the bed. The vine would break.";
    }
    let line = name + " · " + preview.cells.length + (preview.cells.length === 1 ? " bed" : " beds");
    if (preview.burst) line += ", with a sunseed stretch";
    if (preview.extras && preview.extras.length) line += ". The blossom fills the marked side bed";
    if (preview.dew && preview.dew.length) line += ". Dew is on this reach";
    if (preview.win) return line + ". This finishes the bed.";
    if (preview.deadEnd) return line + ". After that, the vine can go no farther.";
    return line + ".";
  }

  function selectDir(dir) {
    if (!attempt || attempt.status !== "play" || busy()) return;
    selectedDir = dir;
    window.GrowAudio.ui();
    updatePlay();
  }

  function commit() {
    if (!attempt || attempt.status !== "play" || busy() || !selectedDir) return;
    const lv = level();
    const sim = E.preview(lv, posOf(lv, attempt.state), selectedDir);
    if (!sim.ok) {
      if (attempt.shield > 0) {
        attempt.shield = 0;
        window.GrowAudio.shield();
        $("note").textContent = "The barkshield takes the blow. The vine stays.";
        say("Shield spent. The vine did not break.");
        persist();
        updatePlay();
        return;
      }
      window.GrowAudio.fail();
      anim = {
        kind: "wilt",
        t0: performance.now(),
        dur: reduced ? 1 : 460,
        ghostCells: sim.cells,
        after: function () { loseBreak(sim); },
      };
      updatePlay();
      return;
    }
    const st = attempt.state;
    st.history.push({
      vine: st.vine.map(function (c) { return { x: c.x, y: c.y }; }),
      filled: Object.assign({}, st.filled),
      runners: st.runners.map(function (r) { return Object.assign({}, r); }),
      pulse: st.pulse,
      dewIds: [],
    });
    const from = st.vine.length;
    st.vine = st.vine.concat(sim.cells.map(function (c) { return { x: c.x, y: c.y }; }));
    sim.cells.forEach(function (c) { st.filled[c.x + "," + c.y] = true; });
    sim.extras.forEach(function (e) {
      st.filled[e.x + "," + e.y] = true;
      st.runners.push({ x: e.x, y: e.y, fromX: e.fromX, fromY: e.fromY });
    });
    st.pulse = sim.pulse;
    attempt.moves += 1;
    if (!save.coached) save.coached = true;
    grantDew(sim);
    if (navigator.vibrate) navigator.vibrate(12);
    window.GrowAudio.grow();
    if (sim.burst) window.GrowAudio.burst();
    if (sim.extras.length) window.GrowAudio.branch();
    if (sim.dew.length) window.GrowAudio.dew();
    selectedDir = null;
    anim = {
      kind: "grow",
      vine: st.vine,
      from: from,
      to: st.vine.length,
      t0: performance.now(),
      dur: reduced ? 1 : 380 + sim.cells.length * 50,
      after: afterGrow,
    };
    persist();
    updatePlay();
  }

  function grantDew(sim) {
    const ids = [];
    sim.dew.forEach(function (d) {
      const id = level().id + ":" + d.x + "," + d.y;
      if (!save.dewFound[id]) {
        save.dewFound[id] = true;
        Econ.addCredits(save, 1);
        ids.push(id);
        floats.push({ x: d.x, y: d.y, text: "+1", t0: performance.now() });
      }
    });
    const hist = attempt.state.history;
    hist[hist.length - 1].dewIds = ids;
    const gained = Econ.syncUnlocks(save);
    if (gained.indexOf("pocketDew") >= 0) {
      say("Pocket Dew awakened.");
    }
  }

  function afterGrow() {
    const lv = level();
    const pos = posOf(lv, attempt.state);
    if (E.isWin(lv, pos)) { celebrate(); return; }
    if (E.legalDirs(lv, pos).length === 0) {
      loseBoxed(E.remaining(lv, pos));
      return;
    }
    updatePlay();
  }

  function celebrate() {
    attempt.status = "won";
    $("note").textContent = "It blooms.";
    window.GrowAudio.win();
    anim = {
      kind: "win",
      t0: performance.now(),
      dur: reduced ? 1 : 780,
      after: showWin,
    };
    updatePlay();
  }

  function showWin() {
    const lv = level();
    const first = !save.cleared[lv.id];
    refundUnused();
    save.cleared[lv.id] = true;
    Econ.addCredits(save, first ? lv.reward : lv.cost);
    let regionNote = "";
    if (lv.id === "vine-6" && !save.regionClaimed) {
      save.regionClaimed = true;
      save.softCap = 12;
      Econ.addCredits(save, 6);
      save.perks.moonpass += 1;
      save.perks.barkshield += 1;
      regionNote = "<p>The Vine House is yours. +6 credits, a Moonpass, and a Barkshield. Orchid, Thorn, and Moss stay dark beyond the glass.</p>";
    }
    const awakened = Econ.syncUnlocks(save);
    const awake = awakened.length
      ? "<p>Awakened: " + esc(awakened.map(function (id) { return Econ.PERKS[id].name; }).join(", ")) + ".</p>"
      : "";
    const rewardLine = first
      ? "+" + lv.reward + " credits for the first bloom."
      : "The attempt's credits return.";
    persist();
    updatePill();
    say(lv.name + " blooms. " + rewardLine);
    openSheet({
      title: lv.name + " blooms",
      html: "<p>" + esc(rewardLine) + "</p>" + regionNote + awake,
      dismiss: false,
      actions: lv.id === "vine-6"
        ? [{ label: "See the houses", primary: true, run: function () { closeSheet(); attempt = null; show("region"); } }]
        : [
          { label: "Next bed", primary: true, run: function () {
            closeSheet();
            attempt = null;
            if (index < LEVELS.length - 1) { index += 1; show("prepare"); }
            else show("region");
          } },
          { label: "The house", run: function () { closeSheet(); attempt = null; show("region"); } },
        ],
    });
  }

  function loseBoxed(rem) {
    attempt.status = "lost";
    window.GrowAudio.fail();
    const close = rem === 1 ? "One bed from bloom." : rem === 2 ? "Two beds from bloom." : rem + " beds still pale.";
    say(close);
    const actions = [];
    if (attempt.state.undosLeft > 0 && attempt.state.history.length) {
      actions.push({ label: "Curl back", primary: true, run: function () { closeSheet(); doUndo(); } });
    }
    actions.push({ label: "Try again", primary: actions.length === 0, run: function () {
      refundUnused();
      persist();
      closeSheet();
      attempt = null;
      show("prepare");
    } });
    actions.push({ label: "Leave", run: function () {
      refundUnused();
      persist();
      closeSheet();
      attempt = null;
      show("region");
    } });
    openSheet({
      title: "It stalls",
      html: "<p>" + esc(close) + "</p><p>The beds were visible the whole time.</p>",
      dismiss: false,
      actions: actions,
    });
    updatePlay();
  }

  function loseBreak() {
    attempt.status = "lost";
    const pos = posOf(level(), attempt.state);
    const rem = E.remaining(level(), pos);
    const close = rem <= 2 ? (rem === 1 ? "One bed from bloom." : "Two beds from bloom.") : "The vine breaks.";
    say(close);
    openSheet({
      title: "It breaks",
      html: "<p>" + esc(close) + "</p>",
      dismiss: false,
      actions: [
        { label: "Try again", primary: true, run: function () {
          refundUnused();
          persist();
          closeSheet();
          attempt = null;
          show("prepare");
        } },
        { label: "Leave", run: function () {
          refundUnused();
          persist();
          closeSheet();
          attempt = null;
          show("region");
        } },
      ],
    });
    updatePlay();
  }

  function doUndo() {
    if (!attempt || busy()) return;
    const st = attempt.state;
    if (st.undosLeft <= 0 || !st.history.length || attempt.status === "won") return;
    const prev = st.history[st.history.length - 1];
    const oldVine = st.vine.map(function (c) { return { x: c.x, y: c.y }; });
    const from = st.vine.length;
    (prev.dewIds || []).forEach(function (id) {
      if (save.dewFound[id]) {
        delete save.dewFound[id];
        save.credits = Math.max(0, save.credits - 1);
      }
    });
    attempt.state = {
      vine: prev.vine,
      filled: prev.filled,
      runners: prev.runners,
      pulse: prev.pulse,
      undosLeft: st.undosLeft - 1,
      history: st.history.slice(0, -1),
    };
    attempt.status = "play";
    selectedDir = null;
    anim = {
      kind: "undo",
      vine: oldVine,
      from: from,
      to: prev.vine.length,
      t0: performance.now(),
      dur: reduced ? 1 : 260,
    };
    persist();
    say("Curled back.");
    updatePlay();
  }

  function useLantern() {
    if (!attempt || attempt.status !== "play" || busy() || save.perks.lantern < 1) return;
    const path = E.solve(level(), posOf(level(), attempt.state));
    if (!path || !path.length) {
      $("note").textContent = "The lantern finds no bloom from here.";
      say("No path remains.");
      return;
    }
    save.perks.lantern -= 1;
    attempt.hintDir = path[0];
    selectedDir = path[0];
    persist();
    window.GrowAudio.ui();
    say("The lantern leans " + DIR_NAME[path[0]] + ".");
    updatePlay();
  }

  function openSheet(opts) {
    sheetKind = opts.dismiss ? "info" : "modal";
    $("sheet-title").textContent = opts.title;
    $("sheet-body").innerHTML = opts.html || "";
    const actions = $("sheet-actions");
    actions.innerHTML = "";
    (opts.actions || []).forEach(function (a) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = a.primary ? "primary" : "ghost";
      btn.textContent = a.label;
      btn.addEventListener("click", a.run);
      actions.appendChild(btn);
    });
    $("overlay").hidden = false;
    const first = actions.querySelector("button");
    if (first) first.focus();
  }

  function closeSheet() {
    $("overlay").hidden = true;
    sheetKind = null;
  }

  function openHelp() {
    openSheet({
      title: "How the vine grows",
      dismiss: true,
      html: [
        "<p>Tap a direction. A ghost vine marks the exact beds. Tap Grow to commit. Nothing is hidden, and nothing is random.</p>",
        "<p>The beads are the law. A young shoot steps one bed. Later: step, step, then a straight stretch of two. Heartvine only steps.</p>",
        "<p>Fill every pale bed. Iron breaks the vine. If it can go no farther with beds still pale, it stalls. You have one undo.</p>",
        "<p>Dew adds a credit. A blossom fills the marked neighbour. A sunseed adds one bed in the direction you were already growing.</p>",
        "<p>Each attempt spends credits. One credit returns every 90 seconds, up to a full garden. Perks are optional. They never cost money.</p>",
      ].join(""),
      actions: [{ label: "Tend the vine", primary: true, run: closeSheet }],
    });
  }

  function openPerks() {
    Econ.reconcile(save);
    const cards = Object.keys(Econ.PERKS).map(function (id) {
      const perk = Econ.PERKS[id];
      const owned = save.perks[id];
      const awake = save.unlocked[id] ? "Awake" : perk.unlock;
      return (
        "<article class='perk-card'>" +
        "<p class='kind'>" + (perk.kind === "ease" ? "Ease a bed" : "Keep growing") + "</p>" +
        "<header><h3>" + esc(perk.name) + "</h3><span>×" + owned + "</span></header>" +
        "<p>" + esc(perk.blurb) + "</p>" +
        "<p>" + esc(awake) + (perk.kind === "time" ? " Best banked when the garden is already full." : "") + "</p>" +
        "<div class='row'><span>" + perk.price + " credits</span>" +
        "<button type='button' data-buy='" + id + "'" + (save.credits < perk.price ? " disabled" : "") + ">Buy</button></div>" +
        (id === "pocketDew"
          ? "<div class='row'><span>Use now</span><button type='button' data-use='pocketDew'" + (owned < 1 ? " disabled" : "") + ">Drip +1</button></div>"
          : "") +
        "</article>"
      );
    }).join("");
    const wait = Econ.msToNext(save);
    openSheet({
      title: "Perks",
      dismiss: true,
      html: "<p>" + save.credits + " credits. " +
        (wait ? "Next credit in " + fmt(wait) + "." : "The garden is full, so the clock waits.") +
        " The clock fills to " + save.softCap + ". Wins can rise higher. Nothing here costs money.</p>" + cards,
      actions: [{ label: "Close", primary: true, run: closeSheet }],
    });
    $("sheet-body").querySelectorAll("[data-buy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        buy(btn.getAttribute("data-buy"));
      });
    });
    $("sheet-body").querySelectorAll("[data-use]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (save.perks.pocketDew < 1) return;
        save.perks.pocketDew -= 1;
        Econ.addCredits(save, 1);
        persist();
        window.GrowAudio.dew();
        openPerks();
      });
    });
  }

  function buy(id) {
    const perk = Econ.PERKS[id];
    if (!perk || save.credits < perk.price) return;
    Econ.spend(save, perk.price);
    save.perks[id] += 1;
    persist();
    window.GrowAudio.ui();
    openPerks();
  }

  function sizeBoard() {
    if (screen !== "play") return;
    const wrap = $("board-wrap");
    const rect = wrap.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (w < 20 || h < 20) return;
    const canvas = $("board");
    window.GrowRender.fit(canvas, w, h);
    paintBoard();
  }

  function paintBoard() {
    if (!attempt) return;
    const canvas = $("board");
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    window.GrowRender.paint(ctx, canvas.width / dpr, canvas.height / dpr, {
      level: level(),
      state: Object.assign({ spentDew: spentMap(level()) }, attempt.state),
      preview: (anim && anim.kind === "wilt") ? null : previewNow(),
      anim: anim,
      bloom: attempt.status === "won",
      now: performance.now(),
      reduced: reduced,
      floats: floats,
    });
  }

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    if (screen !== "play") { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    if (anim && now >= anim.t0 + anim.dur) {
      const done = anim;
      anim = null;
      if (done.after) done.after();
    }
    floats = floats.filter(function (f) { return now - f.t0 < 900; });
    paintBoard();
  }

  function onKey(ev) {
    const map = { ArrowUp: "N", ArrowRight: "E", ArrowDown: "S", ArrowLeft: "W" };
    if (map[ev.key] && screen === "play" && !sheetKind) {
      ev.preventDefault();
      selectDir(map[ev.key]);
      return;
    }
    if ((ev.key === "Enter" || ev.key === " ") && screen === "play" && !sheetKind && document.activeElement === document.body) {
      ev.preventDefault();
      commit();
    }
    if ((ev.key === "z" || ev.key === "Z" || ev.key === "Backspace") && screen === "play" && !sheetKind) {
      ev.preventDefault();
      doUndo();
    }
    if (ev.key === "Escape") {
      if (!$("overlay").hidden && sheetKind === "info") closeSheet();
      else if (screen !== "title" && screen !== "play") show(screen === "prepare" ? "region" : "title");
      else if (screen === "play") leavePlay();
    }
  }

  $("enter").addEventListener("click", function () { window.GrowAudio.resume(); show("region"); });
  $("open-help").addEventListener("click", openHelp);
  $("nav-back").addEventListener("click", function () {
    if (!$("overlay").hidden && sheetKind === "info") { closeSheet(); return; }
    if (screen === "play") leavePlay();
    else if (screen === "prepare") show("region");
    else show("title");
  });
  $("credit-pill").addEventListener("click", function () { window.GrowAudio.resume(); openPerks(); });
  $("mute").addEventListener("click", function () {
    save.mute = !save.mute;
    persist();
    updatePill();
  });
  $("prep-start").addEventListener("click", begin);
  $("btn-grow").addEventListener("click", function () { window.GrowAudio.resume(); commit(); });
  $("btn-undo").addEventListener("click", doUndo);
  $("btn-lantern").addEventListener("click", useLantern);
  DIRS.forEach(function (d) {
    $("dir-" + d).addEventListener("click", function () { selectDir(d); });
  });
  $("overlay").addEventListener("click", function (ev) {
    if (ev.target === $("overlay") && sheetKind === "info") closeSheet();
  });
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", sizeBoard);
  document.addEventListener("visibilitychange", function () { updatePill(); persist(); });
  if (window.ResizeObserver) new ResizeObserver(sizeBoard).observe($("board-wrap"));

  setInterval(function () {
    const before = save.credits;
    updatePill();
    if (save.credits !== before) persist();
    if (screen === "prepare") refreshAfford();
  }, 500);

  function refreshAfford() {
    const lv = level();
    const free = armed.moonpass && save.perks.moonpass > 0;
    const afford = free || save.credits >= lv.cost;
    $("prep-start").disabled = !afford;
    $("prep-start").textContent = free ? "Begin free" : ("Begin · " + lv.cost);
    const wait = $("prep-wait");
    if (!afford) {
      const ms = Econ.msToNext(save);
      wait.textContent = "Next credit in " + (ms ? fmt(ms) : "a moment") + ". Pocket Dew can be used from the credit button.";
    } else {
      wait.textContent = "Leave before the vine moves and the credits come back.";
    }
  }

  updatePill();
  show("title");
})();
