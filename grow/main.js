"use strict";

(function () {
  const E = window.GrowEngine;
  const Econ = window.GrowEconomy;
  const LEVELS = window.GROW_LEVELS.map(function (def) { return E.prepare(def); });
  const SAVE_KEY = "grow.save.v1";
  const DIRS = ["N", "E", "S", "W"];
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
  let coachOn = false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PRAISE = [
    "Yeah, that's the shape.",
    "And you got the drop.",
    "Nice way around the rock.",
    "Flower took the side bed.",
    "That seed really helped.",
    "Long one. You did it."
  ];
  const NEXT = [
    "Next is Dew Path. It grows 1, then 1, then 2.",
    "Next is Iron Trellis. There's a rock in the way.",
    "Next is Side Blossom. A flower fills an extra bed.",
    "Next is Sunseed Bend. A seed makes one grow longer.",
    "Next is Heartvine. Hard one. One bed at a time, but bigger.",
    "Vine House is done. Orchid, thorn, and moss come after this."
  ];
  const GIFT = {
    secondChance: "Second Chance. One more undo.",
    lantern: "Lantern. It shows a safe direction.",
    barkshield: "Barkshield. It blocks one bad grow.",
    moonpass: "Moonpass. One try that doesn't spend credits.",
    pocketDew: "Pocket Dew. Adds 1 credit when you use it."
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function loadSave() {
    const base = Econ.defaultSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        base.introDone = false;
        return base;
      }
      const data = JSON.parse(raw);
      if (!data || data.v !== 1) {
        base.introDone = false;
        return base;
      }
      ["credits", "softCap", "lastTick", "mute", "coached", "regionClaimed"].forEach(function (k) {
        if (data[k] != null) base[k] = data[k];
      });
      base.cleared = Object.assign({}, data.cleared || {});
      base.dewFound = Object.assign({}, data.dewFound || {});
      base.perks = Object.assign(base.perks, data.perks || {});
      base.unlocked = Object.assign(base.unlocked, data.unlocked || {});
      base.introDone = data.introDone == null ? true : !!data.introDone;
    } catch (err) {
      base.introDone = false;
    }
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
    $("credit-timer").textContent = wait ? ("+1 in " + fmt(wait)) : "credits";
    $("credit-pill").setAttribute("aria-label", save.credits + " credits" + (wait ? ", next credit in " + fmt(wait) : ", full at " + save.softCap));
    $("mute").textContent = save.mute ? "Muted" : "Sound";
    $("mute").setAttribute("aria-pressed", save.mute ? "true" : "false");
    window.GrowAudio.setMuted(!!save.mute);
  }

  function creditWord(n) {
    return n + (n === 1 ? " credit" : " credits");
  }

  function lawLine(lv) {
    const hard = lv.hard ? "Hard. " : "";
    if (lv.cadence.length === 1) return hard + "Each grow moves 1 bed.";
    return hard + "Each grow moves 1, then 1, then 2.";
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
      const costBit = creditWord(lv.cost);
      if (!open) meta.textContent = (lv.hard ? "Hard, after " : "After ") + LEVELS[i - 1].name;
      else meta.textContent = lv.hard ? ("Hard · " + costBit) : costBit;
      left.appendChild(name);
      left.appendChild(meta);
      btn.appendChild(left);
      const mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = save.cleared[lv.id] ? "Done" : "";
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
      if (k === "dew") return "Blue drop: +1 credit";
      if (k === "branch") return "Flower fills the pink bed";
      return "Gold seed adds 1 bed";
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
      "Costs " + creditWord(lv.cost),
      first ? ("First time you finish: +" + lv.reward + " credits") : ("Finish and you get " + creditWord(lv.cost) + " back"),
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
    addSwitch(arms, "undo", "Second Chance", "One more undo this try", save.perks.secondChance);
    addSwitch(arms, "shield", "Barkshield", "Stops one bad grow", save.perks.barkshield);
    addSwitch(arms, "moonpass", "Moonpass", "This try doesn't spend credits", save.perks.moonpass);
    const wait = $("prep-wait");
    Econ.reconcile(save);
    const free = armed.moonpass && save.perks.moonpass > 0;
    const afford = free || save.credits >= lv.cost;
    $("prep-start").disabled = !afford;
    $("prep-start").textContent = free ? "Start free" : ("Start for " + creditWord(lv.cost));
    if (!afford) {
      const ms = Econ.msToNext(save);
      wait.textContent = "Need " + creditWord(lv.cost) + ". Next credit in " + (ms ? fmt(ms) : "a moment") + ".";
    } else {
      wait.textContent = "Back out before you grow and you get the credits back.";
    }
  }

  function addSwitch(parent, key, name, detail, count) {
    if (!count) return;
    const label = document.createElement("label");
    label.className = "switch";
    const text = document.createElement("span");
    text.innerHTML = "<strong>" + esc(name) + "</strong><br><span class='fine'>" + esc(detail) + " · " + count + " left</span>";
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
    say(lv.name + ". Tap an arrow to see where it grows.");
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
      title: "Leave?",
      html: "<p>You already spent the credits. If you didn't use Second Chance or Barkshield, you get it back.</p>",
      dismiss: true,
      actions: [
        { label: "Leave", primary: true, run: function () {
          refundUnused();
          persist();
          attempt = null;
          closeSheet();
          show("region");
        } },
        { label: "Stay", run: closeSheet },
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
    $("shield-line").textContent = attempt.shield > 0 ? "Barkshield is on" : "";
    $("coach").hidden = !(coachOn && attempt.status === "play" && !selectedDir && attempt.moves === 0);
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
      grow.textContent = "Hits";
      grow.classList.add("danger");
    } else if (preview.win) {
      grow.disabled = false;
      grow.textContent = "Finish";
      grow.classList.add("bloom");
    } else if (preview.deadEnd) {
      grow.disabled = false;
      grow.textContent = "Stuck";
      grow.classList.add("warn");
    } else {
      grow.disabled = false;
      grow.textContent = "Grow";
    }
    $("note").textContent = noteFor(preview);
  }

  function noteFor(preview) {
    if (attempt && attempt.status !== "play") return $("note").textContent;
    if (coachOn && !selectedDir) return "";
    if (!selectedDir) return "Tap an arrow, then Grow.";
    if (!preview) return "Tap an arrow, then Grow.";
    if (!preview.ok) {
      if (preview.fail === "stone") return "Hits the rock.";
      if (preview.fail === "vine") return "Runs into the vine.";
      return "Runs off the bed.";
    }
    let line = preview.cells.length === 1 ? "Moves 1 bed." : ("Moves " + preview.cells.length + " beds.");
    if (preview.burst) line += " Seed adds another.";
    if (preview.extras && preview.extras.length) line += " Flower fills the pink one too.";
    if (preview.dew && preview.dew.length) line += " Picks up 1 credit.";
    if (preview.win) return line + " That clears the bed.";
    if (preview.deadEnd) return line + " Then you're stuck.";
    return line;
  }

  function selectDir(dir) {
    if (!attempt || attempt.status !== "play" || busy()) return;
    selectedDir = dir;
    if (coachOn) coachOn = false;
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
        $("note").textContent = "Barkshield caught that.";
        say("Barkshield caught that.");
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
        floats.push({ x: d.x, y: d.y, text: "+1 credit", t0: performance.now() });
      }
    });
    const hist = attempt.state.history;
    hist[hist.length - 1].dewIds = ids;
    const gained = Econ.syncUnlocks(save);
    if (gained.indexOf("pocketDew") >= 0) {
      say("You got Pocket Dew. It adds 1 credit when you use it.");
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
    $("note").textContent = PRAISE[index] || "Yeah, that's the shape.";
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
    const doneCount = Object.keys(save.cleared).length + (first ? 1 : 0);
    refundUnused();
    save.cleared[lv.id] = true;
    Econ.addCredits(save, first ? lv.reward : lv.cost);
    let houseLine = "";
    if (lv.id === "vine-6" && !save.regionClaimed) {
      save.regionClaimed = true;
      save.softCap = 12;
      Econ.addCredits(save, 6);
      save.perks.moonpass += 1;
      save.perks.barkshield += 1;
      houseLine = "<p>+6 credits for the house. Moonpass is a free try. Barkshield blocks one bad grow.</p>";
    }
    const awakened = Econ.syncUnlocks(save);
    const awake = awakened.length
      ? "<p>New: " + esc(awakened.map(function (id) { return GIFT[id] || Econ.PERKS[id].name; }).join(" ")) + "</p>"
      : "";
    const rewardLine = first
      ? ("+" + lv.reward + " credits. " + doneCount + " of " + LEVELS.length + " done.")
      : (creditWord(lv.cost) + " back. You already cleared this one.");
    persist();
    updatePill();
    say(lv.name + " done. " + NEXT[index]);
    const last = index >= LEVELS.length - 1;
    const nxt = last ? null : LEVELS[index + 1];
    openSheet({
      title: lv.name + " done",
      html: "<p>" + esc(rewardLine) + "</p><p>" + esc(NEXT[index]) + "</p>" + houseLine + awake,
      dismiss: false,
      actions: last
        ? [{ label: "Back to beds", primary: true, run: function () { closeSheet(); attempt = null; show("region"); } }]
        : [
          { label: nxt.name + " · " + creditWord(nxt.cost), primary: true, run: goNext },
          { label: "Back to beds", run: function () { closeSheet(); attempt = null; show("region"); } },
        ],
    });
  }

  function goNext() {
    closeSheet();
    refundUnused();
    attempt = null;
    if (index >= LEVELS.length - 1) { show("region"); return; }
    index += 1;
    armed = { undo: false, shield: false, moonpass: false };
    Econ.reconcile(save);
    if (save.credits < level().cost) {
      showNeedCredits();
      return;
    }
    begin();
  }

  function tryAgain() {
    const cost = level().cost;
    refundUnused();
    closeSheet();
    attempt = null;
    armed = { undo: false, shield: false, moonpass: false };
    Econ.reconcile(save);
    persist();
    if (save.credits < cost) {
      showNeedCredits();
      return;
    }
    begin();
  }

  function showNeedCredits() {
    Econ.reconcile(save);
    const ms = Econ.msToNext(save);
    const cost = level().cost;
    const actions = [];
    if (save.perks.pocketDew > 0) {
      actions.push({ label: "Use Pocket Dew", primary: true, run: function () {
        save.perks.pocketDew -= 1;
        Econ.addCredits(save, 1);
        persist();
        closeSheet();
        if (save.credits >= level().cost) begin();
        else showNeedCredits();
      } });
    }
    actions.push({ label: "Back to beds", primary: actions.length === 0, run: function () {
      closeSheet();
      show("region");
    } });
    openSheet({
      title: "Need " + creditWord(cost),
      html: "<p>You have " + creditWord(save.credits) + ". Next credit in " + (ms ? fmt(ms) : "a moment") + ".</p>",
      dismiss: false,
      actions: actions,
    });
  }

  function failTitle(rem, kind) {
    if (rem === 1) return "So close! 1 bed left";
    if (rem === 2) return "So close! 2 beds left";
    if (kind === "stone") return "Hits the rock";
    if (kind === "vine") return "Runs into the vine";
    if (kind === "edge") return "Runs off the bed";
    return rem + " beds still open";
  }

  function failActions() {
    const actions = [];
    if (attempt && attempt.state.undosLeft > 0 && attempt.state.history.length) {
      actions.push({ label: "Undo", primary: true, run: function () { closeSheet(); doUndo(); } });
    }
    actions.push({ label: "Try again · " + creditWord(level().cost), primary: actions.length === 0, run: tryAgain });
    actions.push({ label: "Back to beds", run: function () {
      refundUnused();
      persist();
      closeSheet();
      attempt = null;
      show("region");
    } });
    return actions;
  }

  function loseBoxed(rem) {
    attempt.status = "lost";
    window.GrowAudio.fail();
    const title = failTitle(rem, "box");
    say(title);
    openSheet({ title: title, html: "", dismiss: false, actions: failActions() });
    updatePlay();
  }

  function loseBreak(sim) {
    attempt.status = "lost";
    const rem = E.remaining(level(), posOf(level(), attempt.state));
    const title = failTitle(rem, sim && sim.fail);
    say(title);
    openSheet({ title: title, html: "", dismiss: false, actions: failActions() });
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
    say("Undone.");
    updatePlay();
  }

  function useLantern() {
    if (!attempt || attempt.status !== "play" || busy() || save.perks.lantern < 1) return;
    const path = E.solve(level(), posOf(level(), attempt.state));
    if (!path || !path.length) {
      $("note").textContent = "Can't finish from here.";
      say("Can't finish from here.");
      return;
    }
    save.perks.lantern -= 1;
    attempt.hintDir = path[0];
    selectedDir = path[0];
    if (coachOn) coachOn = false;
    persist();
    window.GrowAudio.ui();
    say("Lantern marked an arrow.");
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
      title: "How to play",
      dismiss: true,
      html: [
        "<p>Fill every pale bed.</p>",
        "<p>Tap an arrow. That shows exactly where this grow goes. Then tap Grow.</p>",
        "<p>The lit number is how many beds this grow moves, in a straight line.</p>",
        "<p>Gray rocks block you. You get one undo.</p>",
      ].join(""),
      actions: [{ label: "Back", primary: true, run: closeSheet }],
    });
  }

  function openPerks() {
    Econ.reconcile(save);
    const cards = Object.keys(Econ.PERKS).map(function (id) {
      const perk = Econ.PERKS[id];
      const owned = save.perks[id];
      const awake = save.unlocked[id] ? "Ready to use" : perk.unlock;
      return (
        "<article class='perk-card'>" +
        "<p class='kind'>" + (perk.kind === "ease" ? "While you play" : "When credits are low") + "</p>" +
        "<header><h3>" + esc(perk.name) + "</h3><span>" + owned + " left</span></header>" +
        "<p>" + esc(perk.blurb) + "</p>" +
        "<p>" + esc(awake) + ".</p>" +
        "<div class='row'><button type='button' data-buy='" + id + "'" + (save.credits < perk.price ? " disabled" : "") + ">Buy for " + perk.price + " " + (perk.price === 1 ? "credit" : "credits") + "</button></div>" +
        (id === "pocketDew"
          ? "<div class='row'><button type='button' data-use='pocketDew'" + (owned < 1 ? " disabled" : "") + ">Use Pocket Dew</button></div>"
          : "") +
        "</article>"
      );
    }).join("");
    const wait = Econ.msToNext(save);
    openSheet({
      title: "Credits",
      dismiss: true,
      html: "<p>" + save.credits + " credits. " +
        (wait ? ("Next credit in " + fmt(wait) + ".") : ("Full at " + save.softCap + ".")) +
        " A win can go past " + save.softCap + ".</p>" + cards,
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
    $("prep-start").textContent = free ? "Start free" : ("Start for " + creditWord(lv.cost));
    const wait = $("prep-wait");
    if (!afford) {
      const ms = Econ.msToNext(save);
      wait.textContent = "Need " + creditWord(lv.cost) + ". Next credit in " + (ms ? fmt(ms) : "a moment") + ".";
    } else {
      wait.textContent = "Back out before you grow and you get the credits back.";
    }
  }

  updatePill();
  if (!save.introDone) {
    save.introDone = true;
    coachOn = true;
    index = 0;
    armed = { undo: false, shield: false, moonpass: false };
    begin();
  } else {
    show("title");
  }
})();
