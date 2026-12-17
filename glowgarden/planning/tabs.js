(function () {
  var tabs = [
    { href: "/glowgarden/planning/", label: "Overview" },
    { href: "/glowgarden/planning/rules/", label: "Rules" },
    { href: "/glowgarden/planning/decisions/", label: "Decisions" }
  ];
  function norm(path) {
    var p = String(path || "").split("?")[0].split("#")[0];
    if (p.endsWith("/index.html")) p = p.slice(0, -"index.html".length);
    if (p && !p.endsWith("/")) p += "/";
    return p;
  }
  function mount() {
    var host = document.getElementById("gg-tabs");
    if (!host) return;
    var here = norm(location.pathname);
    var bar = document.createElement("div");
    bar.className = "gg-bar";
    var home = document.createElement("a");
    home.className = "gg-home";
    home.href = "/";
    home.textContent = "Home";
    var nav = document.createElement("nav");
    nav.className = "gg-nav";
    nav.setAttribute("aria-label", "Glow Garden planning");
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
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
