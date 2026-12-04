"use strict";

/* Credits, the refill clock, and perks. No real-money prices. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GrowEconomy = api;
})(typeof self !== "undefined" ? self : this, function () {
  const INTERVAL = 90000;
  const HARD_MAX = 40;

  const PERKS = {
    secondChance: {
      name: "Extra undo",
      kind: "ease",
      price: 3,
      blurb: "One more undo on the next try. If you don't use it, you keep it.",
      unlock: "After First Shoot",
    },
    lantern: {
      name: "Hint",
      kind: "ease",
      price: 4,
      blurb: "Points to a direction that can still finish this bed.",
      unlock: "After Iron Trellis",
    },
    barkshield: {
      name: "Shield",
      kind: "ease",
      price: 4,
      blurb: "Stops one grow that would hit a rock or run off the bed.",
      unlock: "After Sunseed Bend",
    },
    moonpass: {
      name: "Free try",
      kind: "time",
      price: 3,
      blurb: "Start a bed without spending credits.",
      unlock: "After Side Blossom",
    },
    pocketDew: {
      name: "Spare credit",
      kind: "time",
      price: 1,
      blurb: "Adds 1 credit right now, even if you have none.",
      unlock: "After you pick up 3 drops",
    },
  };

  function at(now) {
    return now == null ? Date.now() : now;
  }

  function defaultSave(now) {
    return {
      v: 1,
      credits: 8,
      softCap: 10,
      lastTick: at(now),
      cleared: {},
      perks: {
        secondChance: 0,
        lantern: 0,
        barkshield: 0,
        moonpass: 0,
        pocketDew: 0,
      },
      unlocked: {
        secondChance: false,
        lantern: false,
        barkshield: false,
        moonpass: false,
        pocketDew: false,
      },
      dewFound: {},
      regionClaimed: false,
      mute: false,
      coached: false,
    };
  }

  function reconcile(save, now) {
    const t = at(now);
    if (save.credits >= save.softCap) {
      save.lastTick = t;
      return save;
    }
    const gain = Math.floor((t - save.lastTick) / INTERVAL);
    if (gain > 0) {
      const add = Math.min(gain, save.softCap - save.credits);
      save.credits += add;
      save.lastTick += add * INTERVAL;
      if (save.credits >= save.softCap) save.lastTick = t;
    }
    return save;
  }

  function addCredits(save, n, now) {
    save.credits = Math.min(HARD_MAX, save.credits + n);
    if (save.credits >= save.softCap) save.lastTick = at(now);
    return save;
  }

  function spend(save, n, now) {
    const before = save.credits;
    save.credits -= n;
    if (save.credits < 0) save.credits = 0;
    if (before >= save.softCap && save.credits < save.softCap) {
      save.lastTick = at(now);
    } else if (save.credits >= save.softCap) {
      save.lastTick = at(now);
    }
    return save;
  }

  function msToNext(save, now) {
    if (save.credits >= save.softCap) return 0;
    const elapsed = at(now) - save.lastTick;
    return Math.max(0, INTERVAL - elapsed);
  }

  function syncUnlocks(save) {
    const gained = [];
    const rules = [
      ["secondChance", !!save.cleared["vine-1"]],
      ["lantern", !!save.cleared["vine-3"]],
      ["moonpass", !!save.cleared["vine-4"]],
      ["barkshield", !!save.cleared["vine-5"]],
      ["pocketDew", Object.keys(save.dewFound).length >= 3],
    ];
    for (let i = 0; i < rules.length; i++) {
      const id = rules[i][0];
      if (rules[i][1] && !save.unlocked[id]) {
        save.unlocked[id] = true;
        save.perks[id] += 1;
        gained.push(id);
      }
    }
    return gained;
  }

  return {
    INTERVAL: INTERVAL,
    HARD_MAX: HARD_MAX,
    PERKS: PERKS,
    defaultSave: defaultSave,
    reconcile: reconcile,
    addCredits: addCredits,
    spend: spend,
    msToNext: msToNext,
    syncUnlocks: syncUnlocks,
  };
});
