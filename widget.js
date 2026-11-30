/*
  widget.js — the chat window. No libraries needed.

  Use on ANY website (this is the one line you give to clients):
    <script src="https://YOUR-SITE/widget.js"
            data-api="https://YOUR-BACKEND.hf.space"
            data-title="Ask Trailhead Supply"
            data-color="#1F4E5A"></script>

  Options (data-...):
    data-api        backend URL (required)
    data-title      text on top of the chat window
    data-color      main colour of the bubble / header
    data-greeting   first message the bot shows
    data-mode       "bubble" (default, floating button) or "inline" (sits inside a page element)
    data-target     CSS selector of the element to put the inline chat in (only for inline mode)
    data-suggest    suggested questions, separated by |
*/
(function () {
  var s = document.currentScript;
  var cfg = {
    api: (s.dataset.api || "").replace(/\/$/, ""),
    title: s.dataset.title || "Ask us anything",
    color: s.dataset.color || "#1F4E5A",
    greeting: s.dataset.greeting || "Hi! Ask me anything about our products, shipping or returns.",
    mode: s.dataset.mode || "bubble",
    target: s.dataset.target,
    suggest: (s.dataset.suggest || "").split("|").filter(Boolean),
  };

  var css = `
  .rbw, .rbw * { box-sizing: border-box; font-family: inherit; }
  .rbw { --c: ${cfg.color}; display:flex; flex-direction:column; background:#fff; color:#1B2420;
         border:1px solid #D5DAD3; border-radius:14px; overflow:hidden; font-size:15px; line-height:1.45; }
  .rbw-float { position:fixed; right:20px; bottom:88px; width:min(370px, calc(100vw - 32px));
               height:min(540px, calc(100vh - 120px)); z-index:99999; box-shadow:0 12px 40px rgba(20,30,25,.22); }
  .rbw-inline { width:100%; height:100%; min-height:420px; }
  .rbw-hidden { display:none; }
  .rbw-head { background:var(--c); color:#fff; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:8px; }
  .rbw-head b { font-size:15px; font-weight:600; }
  .rbw-head small { display:block; opacity:.8; font-size:12px; }
  .rbw-x { background:none; border:0; color:#fff; font-size:22px; cursor:pointer; line-height:1; padding:2px 6px; border-radius:6px; }
  .rbw-log { flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:10px; background:#F7F8F5; }
  .rbw-msg { max-width:85%; padding:9px 13px; border-radius:12px; white-space:pre-wrap; word-wrap:break-word; }
  .rbw-bot { background:#fff; border:1px solid #E1E5DE; align-self:flex-start; border-bottom-left-radius:4px; }
  .rbw-user { background:var(--c); color:#fff; align-self:flex-end; border-bottom-right-radius:4px; }
  .rbw-err { background:#FFF4E5; border:1px solid #F0C98A; align-self:flex-start; }
  .rbw-src { display:flex; flex-wrap:wrap; gap:4px; margin-top:6px; }
  .rbw-src span { font-size:11.5px; background:#FFF1A8; color:#4A3F00; padding:1px 7px; border-radius:4px; }
  .rbw-typing { color:#6B746E; font-style:italic; }
  .rbw-chips { display:flex; flex-wrap:wrap; gap:6px; padding:0 16px 10px; background:#F7F8F5; }
  .rbw-chips button { border:1px solid #C9D0C7; background:#fff; color:#1B2420; border-radius:999px; padding:5px 11px; font-size:13px; cursor:pointer; }
  .rbw-chips button:hover { border-color:var(--c); }
  .rbw-form { display:flex; gap:8px; padding:10px; border-top:1px solid #E1E5DE; background:#fff; }
  .rbw-form input { flex:1; border:1px solid #C9D0C7; border-radius:10px; padding:10px 12px; font-size:15px; min-width:0; }
  .rbw-form button { background:var(--c); color:#fff; border:0; border-radius:10px; padding:0 16px; font-weight:600; cursor:pointer; }
  .rbw-form button:disabled { opacity:.5; cursor:default; }
  .rbw :focus-visible { outline:3px solid #F2C94C; outline-offset:2px; }
  .rbw-launch { position:fixed; right:20px; bottom:20px; width:58px; height:58px; border-radius:50%; border:0; cursor:pointer;
                background:${cfg.color}; color:#fff; z-index:99999; box-shadow:0 6px 20px rgba(20,30,25,.3); display:grid; place-items:center; }
  .rbw-launch:focus-visible { outline:3px solid #F2C94C; outline-offset:3px; }
  `;
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var history = [];
  var box = document.createElement("div");
  box.className = "rbw " + (cfg.mode === "inline" ? "rbw-inline" : "rbw-float rbw-hidden");
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", cfg.title);
  box.innerHTML =
    '<div class="rbw-head"><div><b></b><small>Answers come from the business\'s own documents</small></div>' +
    (cfg.mode === "inline" ? "" : '<button class="rbw-x" aria-label="Close chat">×</button>') + "</div>" +
    '<div class="rbw-log" aria-live="polite"></div>' +
    '<div class="rbw-chips"></div>' +
    '<form class="rbw-form"><input type="text" maxlength="500" placeholder="Type your question" aria-label="Your question" />' +
    '<button type="submit">Send</button></form>';
  box.querySelector("b").textContent = cfg.title;

  var log = box.querySelector(".rbw-log");
  var chips = box.querySelector(".rbw-chips");
  var form = box.querySelector("form");
  var input = form.querySelector("input");
  var sendBtn = form.querySelector("button");

  function add(text, who, sources) {
    var d = document.createElement("div");
    d.className = "rbw-msg rbw-" + who;
    d.textContent = text;
    if (sources && sources.length) {
      var src = document.createElement("div");
      src.className = "rbw-src";
      sources.forEach(function (n) {
        var t = document.createElement("span");
        t.textContent = n.replace(/\.(md|txt|pdf)$/i, "").replace(/^\d+_/, "").replace(/_/g, " ");
        t.title = "Source document: " + n;
        src.appendChild(t);
      });
      d.appendChild(src);
    }
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }

  function ask(q) {
    q = (q || "").trim();
    if (!q || sendBtn.disabled) return;
    chips.style.display = "none";
    add(q, "user");
    input.value = "";
    sendBtn.disabled = true;
    var wait = add("Looking through the documents…", "bot");
    wait.classList.add("rbw-typing");
    var slow = setTimeout(function () {
      wait.textContent = "The server is waking up. This can take up to a minute the first time…";
    }, 8000);

    fetch(cfg.api + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: q, history: history }),
    })
      .then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; });
      })
      .then(function (res) {
        wait.remove();
        if (!res.ok) throw new Error((res.j && res.j.detail) || "Error " + res.status);
        add(res.j.answer, "bot", res.j.sources);
        history.push({ role: "user", content: q }, { role: "assistant", content: res.j.answer });
      })
      .catch(function (e) {
        wait.remove();
        var msg = typeof e.message === "string" && e.message.indexOf("Failed to fetch") === -1
          ? e.message
          : "Couldn't reach the assistant. Check your connection and send the question again.";
        add(msg, "err");
      })
      .finally(function () {
        clearTimeout(slow);
        sendBtn.disabled = false;
        input.focus();
      });
  }

  add(cfg.greeting, "bot");
  cfg.suggest.forEach(function (q) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = q;
    b.onclick = function () { ask(q); };
    chips.appendChild(b);
  });
  form.onsubmit = function (e) { e.preventDefault(); ask(input.value); };

  function mount() {
    if (cfg.mode === "inline") {
      (document.querySelector(cfg.target) || document.body).appendChild(box);
      return;
    }
    document.body.appendChild(box);
    var launch = document.createElement("button");
    launch.className = "rbw-launch";
    launch.setAttribute("aria-label", "Open chat");
    launch.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
    document.body.appendChild(launch);
    function toggle() {
      box.classList.toggle("rbw-hidden");
      if (!box.classList.contains("rbw-hidden")) input.focus();
    }
    launch.onclick = toggle;
    box.querySelector(".rbw-x").onclick = toggle;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
