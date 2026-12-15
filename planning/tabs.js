(function () {
  var tabs = [
    { href: "/planning/process/", label: "Process" },
    { href: "/planning/guidelines/", label: "Guidelines" },
    { href: "/planning/style/", label: "Style" },
    { href: "/planning/check/", label: "Check" },
    { href: "/planning/rooms/", label: "Room Unlocks" },
    { href: "/planning/recipes/", label: "Recipes" },
    { href: "/planning/archive/", label: "Archive" }
  ];

  function norm(path) {
    var p = String(path || "").split("?")[0];
    if (p.endsWith("/index.html")) p = p.slice(0, -"index.html".length);
    if (p && !p.endsWith("/")) p += "/";
    return p;
  }

  function css() {
    if (document.getElementById("plan-tabs-css")) return;
    var style = document.createElement("style");
    style.id = "plan-tabs-css";
    style.textContent = [
      ".plan-bar{display:flex;align-items:center;gap:12px;margin:0 0 18px;}",
      ".plan-home{flex:none;color:#aaa;font-size:0.8rem;text-decoration:none;}",
      ".plan-nav{display:flex;gap:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;flex:1;min-width:0;}",
      ".plan-nav a{flex:none;color:#ccc;text-decoration:none;font-size:0.9rem;padding:8px 12px;border-radius:9px;white-space:nowrap;}",
      ".plan-nav a[aria-current=page]{background:#2c2c42;color:#fff;}",
      ".to-top{position:fixed;right:16px;bottom:16px;z-index:20;background:#2c2c42;color:#eee;border:0;border-radius:9px;padding:10px 14px;font:inherit;font-size:0.85rem;cursor:pointer;}",
      ".to-top:active{background:#3a3a55;}"
    ].join("");
    document.head.appendChild(style);
  }

  function mount() {
    var host = document.getElementById("plan-tabs");
    if (!host) return;
    var here = norm(location.pathname);
    var bar = document.createElement("div");
    bar.className = "plan-bar";
    var home = document.createElement("a");
    home.className = "plan-home";
    home.href = "/";
    home.textContent = "Home";
    var nav = document.createElement("nav");
    nav.className = "plan-nav";
    nav.setAttribute("aria-label", "Planning");
    tabs.forEach(function (tab) {
      var link = document.createElement("a");
      link.href = tab.href;
      link.textContent = tab.label;
      if (norm(tab.href) === here) link.setAttribute("aria-current", "page");
      nav.appendChild(link);
    });
    bar.appendChild(home);
    bar.appendChild(nav);
    host.appendChild(bar);
  }

  function topButton() {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "to-top";
    button.textContent = "Top";
    button.hidden = true;
    button.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.body.appendChild(button);
    function onScroll() {
      button.hidden = window.scrollY < 280;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function boot() {
    css();
    mount();
    topButton();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
