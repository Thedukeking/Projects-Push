(function (root) {
  function key(area, level) {
    return area * 100 + level;
  }

  function chainById(plan, id) {
    for (var i = 0; i < plan.chains.length; i++) {
      if (plan.chains[i].id === id) return plan.chains[i];
    }
    return null;
  }

  function place(area, level) {
    if (!area) return "nowhere";
    return "Area " + area + " - Level " + level;
  }

  function labelOf(level) {
    if (!level.name) return "Area " + level.area;
    return "Area " + level.area + " - Level " + level.level + ": " + level.name;
  }

  function callbacksFor(plan, pieceId, chainId) {
    return plan.callbacks.filter(function (item) {
      return item.pieceId === pieceId && (!chainId || item.chainId === chainId);
    });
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
      } else if (starts.length > 3) {
        fails.push(title + " starts with " + starts.length + " open pieces. At most 3 can be open.");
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
        if (pct < 70) {
          warn(level.area, title + " opens at " + share + ", below the usual 70 to 90%.");
        } else if (pct > 90 && pct < 100) {
          warn(level.area, title + " opens at " + share + ", between 90% and 100%.");
        } else if (pct === 100) {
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
          var here = key(level.area, level.level);
          var unlocked = chain.unlock && key(chain.unlock.area, chain.unlock.level) <= here;
          if (!unlocked) {
            blocked = true;
            var marked = callbacksFor(plan, piece.id, chain.id);
            if (!marked.length) {
              fails.push(piece.name + " needs " + chain.name + ", which arrives at " + place(chain.unlock && chain.unlock.area, chain.unlock && chain.unlock.level) + ", and the piece is not marked as a callback.");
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
      var here = key(owner.level.area, owner.level.level);
      var named = key(item.area, item.level);
      if (named <= here) {
        ownerFail(levels, title, owner.piece.name + " is marked as a callback from " + place(item.area, item.level) + ", which is not a later level.");
      }
      if (!chain || !chain.unlock) {
        ownerFail(levels, title, owner.piece.name + " callback has no arrival for its chain.");
        return;
      }
      var real = key(chain.unlock.area, chain.unlock.level);
      if (real !== named) {
        ownerFail(levels, title, owner.piece.name + " says " + chain.name + " comes from " + place(item.area, item.level) + ", but it arrives at " + place(chain.unlock.area, chain.unlock.level) + ".");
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
      return "Area " + area + ": " + n + (n === 1 ? " level" : " levels") + ", " + warnCount + " warnings, " + byArea[area].fails + " fails";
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
