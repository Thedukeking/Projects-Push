(function (root) {
  function chainById(plan, id) {
    for (var i = 0; i < plan.chains.length; i++) {
      if (plan.chains[i].id === id) return plan.chains[i];
    }
    return null;
  }

  function zoneByArea(plan, area) {
    var zones = plan.zones || [];
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].area === area) return zones[i];
    }
    return null;
  }

  function regionOf(plan, level) {
    if (level && level.region != null) return level.region;
    var zone = zoneByArea(plan, level && level.area);
    return zone && zone.region != null ? zone.region : null;
  }

  function levelAt(plan, area, level) {
    for (var i = 0; i < plan.levels.length; i++) {
      var item = plan.levels[i];
      if (item.area === area && item.level === level) return item;
    }
    return null;
  }

  function place(area, level) {
    if (!area) return "nowhere";
    return "Zone " + area + " - Level " + level;
  }

  function labelOf(level) {
    if (!level.name) return "Zone " + level.area;
    return "Zone " + level.area + " - Level " + level.level + ": " + level.name;
  }

  function callbacksFor(plan, pieceId, chainId) {
    return plan.callbacks.filter(function (item) {
      return item.pieceId === pieceId && (!chainId || item.chainId === chainId);
    });
  }

  // A chain is ready when this level can count on it.
  // Same zone: it has already opened at this level or earlier.
  // Same region, other zone: not guaranteed, because those zones can be played in any order.
  // Earlier region: carried in. Later region: not unlocked.
  function chainReady(plan, chain, level) {
    if (!chain || !chain.unlock || chain.unlock.region == null) return false;
    var here = regionOf(plan, level);
    if (here == null) return false;
    if (chain.unlock.region < here) return true;
    if (chain.unlock.region > here) return false;
    if (chain.unlock.area !== level.area) return false;
    return chain.unlock.level <= level.level;
  }

  function namesSourceZone(text) {
    return /Zone \d+/.test(text || "");
  }

  function runPlanCheck(plan) {
    var chainMap = {};
    plan.chains.forEach(function (chain) { chainMap[chain.id] = chain; });
    var warnings = [];
    var seenWarn = {};
    function warn(area, text) {
      var id = area + "|" + text;
      if (seenWarn[id]) return;
      seenWarn[id] = true;
      warnings.push({ area: area, text: text });
    }
    plan.chains.forEach(function (chain) {
      if (!chain.toPlan) return;
      var area = chain.unlock ? chain.unlock.area : 0;
      warn(area, chain.name + " is still To Plan.");
    });

    var levels = plan.levels.map(function (level) {
      var fails = [];
      var title = labelOf(level);
      var zone = zoneByArea(plan, level.area);
      if (!zone || zone.region == null) {
        fails.push(title + " has no region.");
      } else if (level.region != null && level.region !== zone.region) {
        fails.push(title + " is marked Region " + level.region + ", but Zone " + level.area + " is Region " + zone.region + ".");
      }
      if (!level.pieces || !level.pieces.length) {
        if (level.toPlan) warn(level.area, title + " - Level " + level.level + " is still to plan.");
        return { label: title, area: level.area, fails: fails, share: "", notes: [] };
      }
      var ids = {};
      level.pieces.forEach(function (piece) { ids[piece.id] = piece; });
      var incoming = {};
      level.pieces.forEach(function (piece) { incoming[piece.id] = 0; });
      (level.links || []).forEach(function (link) {
        if (!ids[link[0]] || !ids[link[1]]) {
          fails.push(title + " has a build link that does not match a piece.");
          return;
        }
        incoming[link[1]] += 1;
      });
      var starts = level.pieces.filter(function (piece) { return !incoming[piece.id]; });
      if (level.area === 1 && level.level === 1 && starts.length !== 1) {
        fails.push(title + " starts with " + starts.length + " open pieces. It should start with 1.");
      } else if (!starts.length) {
        fails.push(title + " has no starting piece.");
      }
      var seen = {};
      var queue = starts.map(function (piece) { return piece.id; });
      while (queue.length) {
        var id = queue.shift();
        if (seen[id]) continue;
        seen[id] = true;
        (level.links || []).forEach(function (link) {
          if (link[0] === id) queue.push(link[1]);
        });
      }
      level.pieces.forEach(function (piece) {
        if (!seen[piece.id]) fails.push(piece.name + " is not opened by any build in " + title + ".");
      });

      var notes = [];
      var share = "";
      var total = level.pieces.length;
      if (level.threshold && total) {
        var pct = (level.threshold / total) * 100;
        share = level.threshold + " of " + total + " (" + Math.round(pct) + "%)";
        if (pct === 100) {
          notes.push("Opens at 100% of its pieces.");
        }
      }
      var ready = 0;
      level.pieces.forEach(function (piece) {
        var blocked = false;
        (piece.needs || []).forEach(function (need) {
          var chain = chainMap[need.chainId];
          if (!chain) {
            fails.push(piece.name + " needs a chain that is not on the Recipes list.");
            blocked = true;
            return;
          }
          var needsCallback = !chainReady(plan, chain, level);
          if (needsCallback) {
            blocked = true;
            var marked = callbacksFor(plan, piece.id, chain.id);
            if (!marked.length) {
              var where = chain.unlock ? place(chain.unlock.area, chain.unlock.level) : "nowhere";
              fails.push(piece.name + " needs " + chain.name + ", which is not unlocked yet (" + where + "), and the piece is not marked as a callback.");
            }
          }
          if (chain.toPlan) return;
          if (need.tier == null || need.tier < 1 || need.tier > chain.tiers.length || !chain.tiers[need.tier - 1]) {
            fails.push(piece.name + " uses " + chain.name + " tier " + need.tier + ", which is not on that chain.");
          }
        });
        if (!blocked) ready += 1;
      });
      if (level.threshold && ready < level.threshold) {
        fails.push(title + " opens at " + (share || level.threshold) + ", but only " + ready + " pieces can be built without a callback.");
      } else if (level.threshold && ready > level.threshold) {
        fails.push(title + " opens at " + (share || level.threshold) + ", but " + ready + " pieces can be built without a callback. Every buildable piece must be built.");
      }
      return { label: title, area: level.area, fails: fails, share: share, notes: notes };
    });

    plan.callbacks.forEach(function (item) {
      var chain = chainMap[item.chainId];
      var owner = null;
      plan.levels.forEach(function (level) {
        (level.pieces || []).forEach(function (piece) {
          if (piece.id === item.pieceId) owner = { piece: piece, level: level };
        });
      });
      if (!owner) {
        levels.push({ label: item.pieceId, area: item.area, fails: ["Callback " + item.pieceId + " does not match a piece."] });
        return;
      }
      var title = labelOf(owner.level);
      if (!chain || !chain.unlock) {
        ownerFail(levels, title, owner.piece.name + " callback has no arrival for its chain.");
        return;
      }
      var pieceRegion = regionOf(plan, owner.level);
      var chainRegion = chain.unlock.region;
      if (pieceRegion == null || chainRegion == null) {
        ownerFail(levels, title, owner.piece.name + " callback is missing a region.");
        return;
      }
      var zone = zoneByArea(plan, chain.unlock.area);
      if (zone && zone.region != null && zone.region !== chainRegion) {
        ownerFail(levels, title, chain.name + " unlocks in Region " + chainRegion + ", but Zone " + chain.unlock.area + " is Region " + zone.region + ".");
      }
      // A later region is outside this callback. Carried chains (an earlier region) are allowed.
      // A source zone that is still to plan is not a finished region yet, so it does not fail the current zone.
      var source = levelAt(plan, chain.unlock.area, chain.unlock.level);
      if (chainRegion > pieceRegion && !(source && source.toPlan)) {
        ownerFail(levels, title, owner.piece.name + " needs " + chain.name + ", which unlocks in Region " + chainRegion + ", outside Region " + pieceRegion + ".");
      }
      if (!chainReady(plan, chain, owner.level)) {
        if (item.area !== chain.unlock.area || item.level !== chain.unlock.level) {
          ownerFail(levels, title, owner.piece.name + " needs " + chain.name + ", which unlocks at " + place(chain.unlock.area, chain.unlock.level) + ", but the callback names " + place(item.area, item.level) + ".");
        }
      }
      if (!namesSourceZone(item.note)) {
        warn(owner.level.area, owner.piece.name + " callback does not name a source zone.");
      }
    });

    var seenRegion = {};
    plan.levels.forEach(function (level) {
      var region = regionOf(plan, level);
      if (region == null || seenRegion[region]) return;
      seenRegion[region] = true;
      var names = [];
      plan.chains.forEach(function (chain) {
        if (chain.kind !== "main" || !chain.unlock || chain.unlock.region == null) return;
        if (chain.unlock.region > region) return;
        if (names.indexOf(chain.generator) < 0) names.push(chain.generator);
      });
      if (names.length > 5) {
        warn(level.area, "Region " + region + " has " + names.length + " generators active across its open zones (" + names.join(", ") + "). About five is the limit.");
      }
    });

    var byArea = {};
    levels.forEach(function (level) {
      if (!byArea[level.area]) byArea[level.area] = { levels: 0, fails: 0 };
      byArea[level.area].levels += 1;
      byArea[level.area].fails += level.fails.length;
    });
    warnings.forEach(function (item) {
      if (!byArea[item.area]) byArea[item.area] = { levels: 0, fails: 0 };
    });
    var summary = Object.keys(byArea).sort().map(function (area) {
      var warnCount = warnings.filter(function (item) { return String(item.area) === String(area); }).length;
      var n = byArea[area].levels;
      var fails = byArea[area].fails;
      return "Zone " + area + ": " + n + (n === 1 ? " level" : " levels") + ", " + warnCount + (warnCount === 1 ? " warning" : " warnings") + ", " + fails + (fails === 1 ? " fail" : " fails");
    });
    var seenReport = {};
    plan.levels.forEach(function (level) {
      var region = regionOf(plan, level);
      if (region == null || seenReport[region]) return;
      seenReport[region] = true;
      summary.push("Every zone in Region " + region + " has a star rating: Region " + (Number(region) + 1) + " opens");
    });
    return { summary: summary, levels: levels, warnings: warnings };
  }

  function ownerFail(levels, title, text) {
    for (var i = 0; i < levels.length; i++) {
      if (levels[i].label === title) {
        levels[i].fails.push(text);
        return;
      }
    }
    levels.push({ label: title, area: 0, fails: [text] });
  }

  root.runPlanCheck = runPlanCheck;
})(typeof window !== "undefined" ? window : globalThis);
