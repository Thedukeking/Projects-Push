// Small tip sequence. Each step has text, an optional target selector, and maybe a swipe gate.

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

    if (target) {
      const ring = document.createElement("div");
      ring.className = "tipring";
      ring.style.left = `${target.left - host.left - 6}px`;
      ring.style.top = `${target.top - host.top - 6}px`;
      ring.style.width = `${target.width + 12}px`;
      ring.style.height = `${target.height + 12}px`;
      layer.appendChild(ring);
    }

    const card = document.createElement("button");
    card.type = "button";
    card.className = "tipcard";
    const text = document.createElement("p");
    text.textContent = step.text;
    const hint = document.createElement("span");
    hint.className = "tiphint";
    hint.textContent = step.swipe ? "Swipe" : "Tap";
    card.append(text, hint);
    layer.appendChild(card);

    const width = Math.min(280, host.width - 24);
    card.style.width = `${width}px`;
    const ch = card.offsetHeight;
    let top = 18;
    let arrow = "none";
    if (target) {
      const below = host.bottom - target.bottom;
      const above = target.top - host.top;
      if (below > ch + 28) {
        top = target.bottom - host.top + 18;
        arrow = "up";
      } else if (above > ch + 28) {
        top = target.top - host.top - ch - 18;
        arrow = "down";
      }
    } else {
      top = Math.max(18, (host.height - ch) / 2);
    }
    const mid = target ? (target.left + target.right) / 2 - host.left : host.width / 2;
    const left = Math.min(host.width - width - 12, Math.max(12, mid - width / 2));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    card.dataset.arrow = arrow;

    if (step.swipe) {
      card.disabled = true;
      const finger = document.createElement("div");
      finger.className = "finger";
      const board = root.querySelector(".board");
      const br = board ? board.getBoundingClientRect() : host;
      finger.style.left = `${br.left - host.left + br.width / 2 - 18}px`;
      finger.style.top = `${br.top - host.top + br.height * 0.62}px`;
      layer.appendChild(finger);
    } else {
      card.onclick = () => next();
    }
  }

  function next() {
    index += 1;
    if (index >= steps.length) {
      alive = false;
      layer.remove();
      hooks.onDone?.();
      return;
    }
    place();
  }

  place();
  return {
    notifySwipe() {
      if (alive && steps[index]?.swipe) next();
    },
    isSwipe() {
      return alive && !!steps[index]?.swipe;
    },
    close() {
      alive = false;
      layer.remove();
    },
  };
}
