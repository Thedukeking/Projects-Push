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
    if (step.speaker) {
      const who = document.createElement("b");
      who.className = "tipspeaker";
      who.textContent = step.speaker === "ink" ? "Ink" : step.speaker === "muffin" ? "Muffin" : "Ink and Muffin";
      card.appendChild(who);
    }
    const text = document.createElement("p");
    text.textContent = step.text;
    card.appendChild(text);

    const next = document.createElement("button");
    next.type = "button";
    next.className = "tipnext";
    next.textContent = "Next";
    card.appendChild(next);
    layer.appendChild(card);

    const width = Math.min(300, host.width - 24);
    card.style.width = `${width}px`;
    const ch = card.offsetHeight;
    let top = 18;
    if (target) {
      const below = host.bottom - target.bottom;
      const above = target.top - host.top;
      if (below > ch + 28) top = target.bottom - host.top + 16;
      else if (above > ch + 28) top = target.top - host.top - ch - 16;
      else top = Math.max(12, host.height - ch - 16);
    } else {
      top = Math.max(18, (host.height - ch) / 2);
    }
    const mid = target ? (target.left + target.right) / 2 - host.left : host.width / 2;
    const left = Math.min(host.width - width - 12, Math.max(12, mid - width / 2));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;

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
