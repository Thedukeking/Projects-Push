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

    const width = Math.min(300, host.width - 24);
    card.style.width = `${width}px`;
    const ch = card.offsetHeight;
    let top = Math.max(12, (host.height - ch) / 2);
    if (target) {
      const relTop = target.top - host.top;
      const relBottom = target.bottom - host.top;
      const spaceAbove = relTop;
      const spaceBelow = host.height - relBottom;
      if (spaceBelow >= spaceAbove) top = relBottom + 16;
      else top = relTop - ch - 16;
      top = Math.max(8, Math.min(top, host.height - ch - 8));
      if (top < relBottom && top + ch > relTop) {
        top = spaceBelow >= spaceAbove
          ? Math.min(host.height - ch - 8, relBottom + 12)
          : Math.max(8, relTop - ch - 12);
      }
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
