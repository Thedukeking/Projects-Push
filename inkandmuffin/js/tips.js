// Tip cards. Next sits at the bottom right. A side-swipe step waits for left or right.

export function openTips(root, steps, hooks = {}) {
  let index = 0;
  let alive = true;
  const layer = document.createElement("div");
  layer.className = "tiplayer";
  root.appendChild(layer);

  function hostBox() {
    return root.getBoundingClientRect();
  }

  function targetBox(selector) {
    const nodes = [...root.querySelectorAll(selector)].filter((el) => el.getClientRects().length);
    if (!nodes.length) return null;
    const rects = nodes.map((node) => node.getBoundingClientRect());
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function place() {
    if (!alive) return;
    const step = steps[index];
    layer.replaceChildren();
    const host = hostBox();
    const target = step.target ? targetBox(step.target) : null;
    root.classList.toggle("dimmed", true);

    if (target) {
      const glow = document.createElement("div");
      glow.className = "tipglow";
      glow.style.left = `${target.left - host.left - 8}px`;
      glow.style.top = `${target.top - host.top - 8}px`;
      glow.style.width = `${target.width + 16}px`;
      glow.style.height = `${target.height + 16}px`;
      layer.appendChild(glow);
    }

    const card = document.createElement("div");
    card.className = "tipcard";
    const who = document.createElement("div");
    who.className = "tipwho";
    const faces = step.speaker === "muffin" ? ["muffin"] : step.speaker === "ink" ? ["ink"] : ["ink", "muffin"];
    faces.forEach((name) => {
      const face = document.createElement("img");
      face.src = name === "ink" ? "art/ink-sit.webp" : "art/muffin-sit.webp";
      face.alt = "";
      who.appendChild(face);
    });
    card.appendChild(who);
    const text = document.createElement("p");
    text.textContent = step.text;
    card.appendChild(text);

    const next = document.createElement("button");
    next.type = "button";
    next.className = "tipnext";
    next.textContent = "Next";
    card.appendChild(next);
    layer.appendChild(card);

    const width = Math.min(280, host.width - 24);
    card.style.width = `${width}px`;
    const ch = card.offsetHeight;
    const forbidden = [];
    const toLocal = (rect) => ({
      left: rect.left - host.left,
      top: rect.top - host.top,
      right: rect.right - host.left,
      bottom: rect.bottom - host.top,
    });
    if (target) {
      forbidden.push(toLocal({
        left: target.left - 22,
        top: target.top - 22,
        right: target.right + 22,
        bottom: target.bottom + 22,
      }));
    }
    root.querySelectorAll(".piece").forEach((el) => {
      if (el.getClientRects().length) forbidden.push(toLocal(el.getBoundingClientRect()));
    });
    const overlaps = (a, b) => a.left < b.right + 8 && a.right > b.left - 8 && a.top < b.bottom + 8 && a.bottom > b.top - 8;
    const left = Math.max(12, Math.round((host.width - width) / 2));
    let best = null;
    const prefer = target
      ? ((host.height - (target.bottom - host.top)) >= (target.top - host.top)
        ? target.bottom - host.top + 14
        : target.top - host.top - ch - 14)
      : (host.height - ch) / 2;
    for (let top = 8; top <= host.height - ch - 8; top += 6) {
      const box = { left, top, right: left + width, bottom: top + ch };
      if (forbidden.some((rect) => overlaps(box, rect))) continue;
      const score = -Math.abs(top - prefer);
      if (!best || score > best.score) best = { top, score };
    }
    if (!best) {
      best = { top: Math.max(8, Math.min(prefer, host.height - ch - 8)) };
    }
    card.style.left = `${left}px`;
    card.style.top = `${best.top}px`;

    if (step.swipe) {
      next.disabled = true;
      const finger = document.createElement("div");
      finger.className = "finger side";
      const board = root.querySelector(".board");
      const br = board ? board.getBoundingClientRect() : host;
      finger.style.left = `${br.left - host.left + br.width * 0.25}px`;
      finger.style.top = `${br.top - host.top + br.height * 0.55}px`;
      layer.appendChild(finger);
    } else {
      next.onclick = () => advance();
      card.addEventListener("click", (event) => {
        if (event.target === next) return;
        advance();
      });
    }
  }

  function advance() {
    index += 1;
    if (index >= steps.length) {
      alive = false;
      root.classList.remove("dimmed");
      layer.remove();
      hooks.onDone?.();
      return;
    }
    place();
  }

  place();
  return {
    notifySwipe(dir) {
      if (!alive || !steps[index]?.swipe) return;
      if (steps[index].swipe === "side" && dir !== "L" && dir !== "R") return;
      advance();
    },
    isSwipe() {
      return alive && !!steps[index]?.swipe;
    },
    close() {
      alive = false;
      root.classList.remove("dimmed");
      layer.remove();
    },
  };
}
