/**
 * CyberSandbox — браузерный движок практикума.
 *
 * Framework-agnostic: получает контейнер, рисует DOM, возвращает { destroy, reset }.
 * React-обёртка (CyberSandbox.tsx) только монтирует/размонтирует движок.
 * Никаких зависимостей, никакой сборки для standalone-превью.
 */
import { CHANNEL, COURSES, CTF_TASKS, CTF_TIME_LIMIT } from "./data.js";
import { buildChannelRun, evaluateTask, formatClock, scoreTask, summarizeResults } from "./logic.js";

const ICONS = {
  shield:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 7 3v6c0 4.4-3 7.9-7 9-4-1.1-7-4.6-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
  lock:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2.4"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  alert:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 21 20H3L12 4Z"/><path d="M12 10v4M12 17.2v.1"/></svg>',
  bug:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="10" height="12" rx="5"/><path d="M9 7V5a3 3 0 0 1 6 0v2M3 11h4M17 11h4M3 16h4M17 16h4M12 12v5"/></svg>',
  clock:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3 2"/></svg>',
  arrow:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>',
  cross:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  restart:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a8 8 0 1 1 14 4.5M4 5v5h5"/></svg>',
  spark:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/></svg>',
};

/** Мини-хелпер DOM: class, dataset, style, on*, html (только доверенные иконки). */
function el(tag, props = null, ...children) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "html") node.innerHTML = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key === "style" && typeof value === "object") Object.assign(node.style, value);
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, "");
    else node.setAttribute(key, String(value));
  }

  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  return node;
}

function icon(name, className = "cs-icon") {
  return el("span", { class: className, html: ICONS[name] || ICONS.spark });
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Создать песочницу внутри контейнера. */
export function createCyberSandbox(root, options = {}) {
  if (!root) throw new Error("CyberSandbox: не передан контейнер");

  const opts = {
    navigate:
      typeof options.navigate === "function"
        ? options.navigate
        : (path) => {
            window.location.assign(path);
          },
    registerUrl: options.registerUrl || "/auth/register",
    programsUrl: options.programsUrl || "/grants",
    /** QA/тесты: без анимаций, сразу финальное состояние. */
    instant: options.instant === true,
  };

  let disposed = false;
  let activeTab = "channel";

  const tabChannel = el(
    "button",
    {
      class: "cs-tab is-active",
      type: "button",
      role: "tab",
      id: "cs-tab-channel",
      "aria-selected": "true",
      "aria-controls": "cs-panel-channel",
      onclick: () => setTab("channel"),
    },
    icon("lock", "cs-tab__icon"),
    el("span", null, "Сравнение каналов"),
  );

  const tabCtf = el(
    "button",
    {
      class: "cs-tab",
      type: "button",
      role: "tab",
      id: "cs-tab-ctf",
      "aria-selected": "false",
      "aria-controls": "cs-panel-ctf",
      onclick: () => setTab("ctf"),
    },
    icon("bug", "cs-tab__icon"),
    el("span", null, "Мини-CTF · 3 мин"),
  );

  const channelHost = el("div", {
    class: "cs-view",
    id: "cs-panel-channel",
    role: "tabpanel",
    "aria-labelledby": "cs-tab-channel",
  });

  const ctfHost = el("div", {
    class: "cs-view",
    id: "cs-panel-ctf",
    role: "tabpanel",
    "aria-labelledby": "cs-tab-ctf",
    hidden: true,
  });

  const shell = el(
    "div",
    { class: "cs" },
    el(
      "div",
      { class: "cs__top" },
      el(
        "div",
        { class: "cs__brand" },
        el("span", { class: "cs__mark", html: ICONS.shield }),
        el(
          "div",
          { class: "cs__brand-text" },
          el("p", { class: "cs__kicker" }, "ИнфоТеКС Академия · практикум"),
          el("h3", { class: "cs__name" }, "Песочница «60 секунд»"),
        ),
        el("span", { class: "cs__live" }, el("i"), "интерактив"),
      ),
      el("div", { class: "cs__tabs", role: "tablist", "aria-label": "Режимы практикума" }, tabChannel, tabCtf),
    ),
    el("div", { class: "cs__body" }, channelHost, ctfHost),
    el(
      "p",
      { class: "cs__note" },
      "Реальные атаки и защита требуют настройки инфраструктуры. Здесь — безопасная модель принципов: можно экспериментировать без риска.",
    ),
  );

  root.replaceChildren(shell);

  const channel = mountChannel(channelHost, { instant: opts.instant });
  const ctf = mountCtf(ctfHost, opts);

  function setTab(next) {
    if (next === activeTab) return;
    activeTab = next;

    const isChannel = next === "channel";
    tabChannel.classList.toggle("is-active", isChannel);
    tabCtf.classList.toggle("is-active", !isChannel);
    tabChannel.setAttribute("aria-selected", isChannel ? "true" : "false");
    tabCtf.setAttribute("aria-selected", isChannel ? "false" : "true");

    channelHost.hidden = !isChannel;
    ctfHost.hidden = isChannel;

    if (isChannel) ctf.deactivate();
    else ctf.activate();
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    channel.destroy();
    ctf.destroy();
    root.replaceChildren();
  }

  function reset() {
    channel.reset();
    ctf.reset();
    setTab("channel");
  }

  return { destroy, reset };
}

/* ══════════════════════════════ вкладка «каналы» ══════════════════════════════ */

function mountChannel(host, { instant = false } = {}) {
  let mitm = true;
  let running = false;
  let disposed = false;
  let runId = 0;

  const insecurePackets = el("div", { class: "cs-packets" });
  const securePackets = el("div", { class: "cs-packets" });

  const insecureCapture = el("div", { class: "cs-capture" });
  const secureCapture = el("div", { class: "cs-capture" });
  const insecureStatus = el("div", { class: "cs-lane__status" });
  const secureStatus = el("div", { class: "cs-lane__status" });

  const runButton = el(
    "button",
    { class: "cs-btn cs-btn--primary", type: "button", onclick: () => run() },
    icon("spark", "cs-btn__icon"),
    el("span", null, "Запустить обмен"),
  );

  const resetButton = el(
    "button",
    { class: "cs-btn cs-btn--ghost", type: "button", onclick: () => resetVisuals() },
    icon("restart", "cs-btn__icon"),
    el("span", null, "Сброс"),
  );

  const mitmInput = el("input", {
    class: "cs-switch__input",
    type: "checkbox",
    id: "cs-mitm",
    checked: true,
  });
  mitmInput.addEventListener("change", () => {
    mitm = mitmInput.checked;
    resetVisuals();
  });

  const switchLabel = el(
    "label",
    { class: "cs-switch", for: "cs-mitm" },
    el(
      "span",
      { class: "cs-switch__text" },
      el("strong", null, "Злоумышленник в канале"),
      el("span", null, "перехват открытого трафика"),
    ),
    el(
      "span",
      { class: "cs-switch__control" },
      mitmInput,
      el("span", { class: "cs-switch__track" }, el("span", { class: "cs-switch__thumb" })),
    ),
  );

  const insecureLane = el(
    "article",
    { class: "cs-lane cs-lane--danger" },
    laneHead(CHANNEL.insecure),
    el(
      "div",
      { class: "cs-net" },
      el(
        "div",
        { class: "cs-node" },
        el("span", { class: "cs-node__icon", html: ICONS.lock }),
        el("span", { class: "cs-node__label" }, "клиент"),
      ),
      el(
        "div",
        { class: "cs-wire" },
        el("span", { class: "cs-wire__line" }),
        el(
          "div",
          { class: "cs-attacker cs-attacker--danger" },
          el("span", { class: "cs-attacker__badge" }, "MITM"),
          el("span", { class: "cs-attacker__icon", html: ICONS.bug }),
          el("span", { class: "cs-attacker__text" }, "читает пакеты"),
        ),
        insecurePackets,
      ),
      el(
        "div",
        { class: "cs-node" },
        el("span", { class: "cs-node__icon", html: ICONS.shield }),
        el("span", { class: "cs-node__label" }, "сервер"),
      ),
    ),
    insecureStatus,
    insecureCapture,
  );

  const secureLane = el(
    "article",
    { class: "cs-lane cs-lane--safe" },
    laneHead(CHANNEL.secure),
    el(
      "div",
      { class: "cs-net" },
      el(
        "div",
        { class: "cs-node" },
        el("span", { class: "cs-node__icon", html: ICONS.lock }),
        el("span", { class: "cs-node__label" }, "клиент"),
      ),
      el(
        "div",
        { class: "cs-wire cs-wire--secure" },
        el("span", { class: "cs-wire__line" }),
        el("span", { class: "cs-tunnel" }),
        el("span", { class: "cs-tunnel__label" }, "защищённый конверт · AES-256-GCM"),
        el(
          "div",
          { class: "cs-attacker cs-attacker--safe" },
          el("span", { class: "cs-attacker__badge" }, "MITM"),
          el("span", { class: "cs-attacker__icon", html: ICONS.lock }),
          el("span", { class: "cs-attacker__text" }, "видит только шифртекст"),
        ),
        securePackets,
      ),
      el(
        "div",
        { class: "cs-node" },
        el("span", { class: "cs-node__icon", html: ICONS.shield }),
        el("span", { class: "cs-node__label" }, "сервер"),
      ),
    ),
    secureStatus,
    secureCapture,
  );

  host.append(
    el(
      "div",
      { class: "cs-channel" },
      el(
        "div",
        { class: "cs-channel__intro" },
        el(
          "p",
          { class: "cs-channel__lead" },
          "Один и тот же вход в личный кабинет — по двум каналам. Запустите обмен и сравните, что достанется злоумышленнику.",
        ),
        el("div", { class: "cs-channel__controls" }, switchLabel, el("div", { class: "cs-channel__buttons" }, runButton, resetButton)),
      ),
      el("div", { class: "cs-compare" }, insecureLane, secureLane),
      el(
        "div",
        { class: "cs-channel__hint" },
        icon("shield", "cs-hint__icon"),
        el(
          "p",
          null,
          "Вывод: шифрование без проверки целостности не спасает от подмены, а открытый HTTP не спасает вообще. Защищённый канал — это шифрование + имитовставка + управление ключами.",
        ),
      ),
    ),
  );

  resetVisuals();

  function laneHead(config) {
    return el(
      "header",
      { class: "cs-lane__head" },
      el("span", { class: `cs-lane__dot cs-lane__dot--${config.tone}` }),
      el(
        "div",
        { class: "cs-lane__titles" },
        el("h4", null, config.title),
        el("p", null, config.protocol),
      ),
      el("span", { class: `cs-chip cs-chip--${config.tone}` }, config.chip),
    );
  }

  function capturePlaceholder(text) {
    return el(
      "p",
      { class: "cs-capture__empty" },
      icon("lock", "cs-capture__empty-icon"),
      el("span", null, text),
    );
  }

  function resetVisuals() {
    runId += 1;
    running = false;
    runButton.disabled = false;
    insecurePackets.replaceChildren();
    securePackets.replaceChildren();
    insecureStatus.replaceChildren();
    secureStatus.replaceChildren();
    insecureCapture.replaceChildren(capturePlaceholder("Здесь появится то, что увидит атакующий."));
    secureCapture.replaceChildren(capturePlaceholder("Здесь появится то, что перехватит атакующий."));
    insecureLane.classList.remove("is-attacked");
    secureLane.classList.remove("is-attacked");
    insecureLane.querySelector(".cs-attacker")?.classList.remove("is-active", "is-blocked");
    insecureLane.querySelector(".cs-attacker")?.classList.toggle("is-off", !mitm);
  }

  function showCapture(target, config, variant) {
    if (variant === "off") {
      target.replaceChildren(
        el(
          "div",
          { class: "cs-capture__body" },
          el("p", { class: "cs-capture__title" }, "Злоумышленник выключен"),
          el(
            "p",
            { class: "cs-capture__note" },
            "Но канал всё равно открыт: включите MITM или подключитесь к чужому Wi-Fi — и трафик читается.",
          ),
        ),
      );
      return;
    }

    target.replaceChildren(
      el(
        "div",
        { class: `cs-capture__body cs-capture__body--${variant}` },
        el(
          "div",
          { class: "cs-capture__head" },
          icon(variant === "safe" ? "lock" : "alert", "cs-capture__icon"),
          el("p", { class: "cs-capture__title" }, config.capture.title),
        ),
        el(
          "div",
          { class: "cs-capture__lines" },
          config.capture.lines.map((line) => el("code", null, line)),
        ),
        el("p", { class: "cs-capture__note" }, config.capture.note),
      ),
    );
  }

  function showStatus(target, tone, title) {
    target.replaceChildren(
      el(
        "div",
        { class: `cs-verdict cs-verdict--${tone}` },
        icon(tone === "safe" ? "shield" : "alert", "cs-verdict__icon"),
        el("span", null, title),
      ),
    );
  }

  function animatePacket(container, packet, { intercepted, secure, onIntercept } = {}) {
    return new Promise((resolve) => {
      if (instant) {
        if (intercepted && typeof onIntercept === "function") onIntercept(packet);
        resolve();
        return;
      }

      const node = el(
        "div",
        {
          class: `cs-packet${secure ? " is-secure" : ""}${intercepted ? " is-plain" : ""}`,
        },
        el("span", { class: "cs-packet__label" }, packet.label),
        el("span", { class: "cs-packet__tag" }, packet.tag),
      );

      container.append(node);

      const width = container.clientWidth;
      const nodeWidth = node.offsetWidth || 110;
      const end = Math.max(0, width - nodeWidth - 4);
      const mid = Math.round(end * 0.45);
      const reverse = packet.dir === "s2c";
      const start = reverse ? end : 0;
      const baseTarget = reverse ? 0 : end;
      const stop = intercepted ? mid : baseTarget;

      node.style.transform = `translateX(${start}px)`;

      const first = node.animate(
        [{ transform: `translateX(${start}px)` }, { transform: `translateX(${stop}px)` }],
        { duration: 900, easing: "cubic-bezier(.35,.05,.25,1)", fill: "forwards" },
      );

      first.finished
        .then(async () => {
          if (disposed) {
            node.remove();
            resolve();
            return;
          }

          if (intercepted) {
            node.classList.add("is-captured");
            if (typeof onIntercept === "function") onIntercept(packet);
            await wait(700);
            if (disposed) {
              node.remove();
              resolve();
              return;
            }
            const second = node.animate(
              [{ transform: `translateX(${mid}px)` }, { transform: `translateX(${baseTarget}px)` }],
              { duration: 700, easing: "ease-in-out", fill: "forwards" },
            );
            await second.finished.catch(() => {});
          }

          node.remove();
          resolve();
        })
        .catch(() => {
          node.remove();
          resolve();
        });
    });
  }

  async function animateLane({ packetsHost, config, intercepted, secure, onFirstIntercept }) {
    let firstInterceptShown = false;

    for (const packet of config.packets) {
      if (disposed) return;
      await animatePacket(packetsHost, packet, {
        intercepted,
        secure,
        onIntercept: () => {
          if (firstInterceptShown) return;
          firstInterceptShown = true;
          if (typeof onFirstIntercept === "function") onFirstIntercept(packet);
        },
      });
    }
  }

  async function run() {
    if (running || disposed) return;

    running = true;
    const currentRun = ++runId;
    runButton.disabled = true;

    insecurePackets.replaceChildren();
    securePackets.replaceChildren();
    insecureStatus.replaceChildren();
    secureStatus.replaceChildren();
    insecureCapture.replaceChildren();
    secureCapture.replaceChildren();
    insecureLane.classList.remove("is-attacked");
    secureLane.classList.remove("is-attacked");

    const plan = buildChannelRun({ mitmEnabled: mitm });
    const attacker = insecureLane.querySelector(".cs-attacker");
    attacker?.classList.toggle("is-off", !plan.insecure.intercepted);

    await Promise.all([
      animateLane({
        packetsHost: insecurePackets,
        config: CHANNEL.insecure,
        intercepted: plan.insecure.intercepted,
        secure: false,
        onFirstIntercept: () => {
          insecureLane.classList.add("is-attacked");
          showCapture(insecureCapture, CHANNEL.insecure, "danger");
        },
      }),
      animateLane({
        packetsHost: securePackets,
        config: CHANNEL.secure,
        intercepted: false,
        secure: true,
      }),
    ]);

    if (disposed || currentRun !== runId) {
      running = false;
      runButton.disabled = false;
      return;
    }

    if (!plan.insecure.intercepted) {
      showCapture(insecureCapture, CHANNEL.insecure, "off");
    }
    showCapture(secureCapture, CHANNEL.secure, "safe");

    showStatus(
      insecureStatus,
      plan.insecure.intercepted ? "danger" : "warn",
      plan.insecure.verdict,
    );
    showStatus(secureStatus, "safe", plan.secure.verdict);

    running = false;
    runButton.disabled = false;
  }

  return {
    reset: resetVisuals,
    destroy() {
      disposed = true;
      runId += 1;
    },
  };
}

/* ══════════════════════════════ вкладка «CTF» ══════════════════════════════ */

function mountCtf(host, opts) {
  let disposed = false;
  let active = false;
  let phase = "question"; // question | answered | result
  let taskIndex = 0;
  let results = new Array(CTF_TASKS.length).fill(null);
  let hintUsed = false;
  let timeLeft = CTF_TIME_LIMIT;
  let timerId = null;

  const timerValue = el("span", { class: "cs-timer__value" }, formatClock(timeLeft));
  const timer = el(
    "div",
    { class: "cs-timer" },
    icon("clock", "cs-timer__icon"),
    timerValue,
  );
  const scoreValue = el("strong", { class: "cs-score__value" }, "0");
  const scoreChip = el(
    "div",
    { class: "cs-score" },
    el("span", { class: "cs-score__label" }, "баллы"),
    scoreValue,
  );
  const stepLabel = el("span", { class: "cs-step" }, "Задача 1 из 3");
  const progress = el(
    "div",
    { class: "cs-progress", "aria-hidden": "true" },
    CTF_TASKS.map(() => el("span", { class: "cs-progress__seg" })),
  );
  const taskHost = el("div", { class: "cs-task" });
  const feedbackHost = el("div", { class: "cs-feedback-host" });

  const hud = el(
    "div",
    { class: "cs-ctf__top" },
    el("div", { class: "cs-ctf__meta" }, el("p", { class: "cs-kicker" }, "мини-CTF"), stepLabel),
    el("div", { class: "cs-ctf__hud" }, timer, scoreChip),
  );

  host.append(el("div", { class: "cs-ctf" }, hud, progress, taskHost, feedbackHost));

  function currentTask() {
    return CTF_TASKS[taskIndex];
  }

  function totalScore() {
    return results.reduce((sum, result) => sum + scoreTask(result), 0);
  }

  function updateHud() {
    scoreValue.textContent = String(totalScore());
    stepLabel.textContent =
      phase === "result"
        ? "Результат"
        : `Задача ${taskIndex + 1} из ${CTF_TASKS.length}`;

    timerValue.textContent = phase === "result" ? "—" : formatClock(timeLeft);
    timer.classList.toggle("is-low", phase !== "result" && timeLeft <= 30);

    progress.querySelectorAll(".cs-progress__seg").forEach((segment, index) => {
      const result = results[index];
      segment.className = "cs-progress__seg";
      if (result) segment.classList.add(result.correct ? "is-done" : "is-failed");
      else if (index === taskIndex && phase !== "result") segment.classList.add("is-active");
    });
  }

  function startTick() {
    if (timerId != null || phase === "result") return;
    timerId = window.setInterval(() => {
      if (disposed || !active || phase === "result") return;
      timeLeft -= 1;
      updateHud();
      if (timeLeft <= 0) {
        stopTick();
        handleTimeout();
      }
    }, 1000);
  }

  function stopTick() {
    if (timerId != null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function handleTimeout() {
    if (phase === "result") return;
    if (phase === "question") {
      results[taskIndex] = { correct: false, hintUsed, timedOut: true };
    }
    results = results.map((result) => result || { correct: false, hintUsed: false, timedOut: true });
    renderResult("Время вышло");
  }

  function renderTask() {
    phase = "question";
    hintUsed = false;
    feedbackHost.replaceChildren();
    taskHost.replaceChildren(renderTaskCard(currentTask()));
    updateHud();
  }

  function renderTaskCard(task) {
    const hintBox = el("p", { class: "cs-hint", hidden: true }, task.hint);
    const hintButton = el(
      "button",
      {
        class: "cs-btn cs-btn--ghost cs-btn--sm",
        type: "button",
        onclick: () => {
          if (hintUsed || phase !== "question") return;
          hintUsed = true;
          hintBox.hidden = false;
          hintButton.disabled = true;
          hintButton.textContent = "Подсказка использована (−20)";
        },
      },
      "Подсказка (−20)",
    );

    let content;
    if (task.kind === "rules") content = renderRules(task);
    else if (task.kind === "log") content = renderLog(task);
    else content = renderChoices(task);

    return el(
      "article",
      { class: "cs-card" },
      el(
        "div",
        { class: "cs-card__head" },
        el(
          "div",
          null,
          el("span", { class: "cs-card__cat" }, task.category),
          el("h4", { class: "cs-card__title" }, task.title),
        ),
        el("span", { class: "cs-card__num" }, `0${taskIndex + 1}`),
      ),
      el("p", { class: "cs-card__brief" }, task.brief),
      content,
      el("div", { class: "cs-card__tools" }, hintButton, hintBox),
    );
  }

  function renderRules(task) {
    const head = el(
      "div",
      { class: "cs-rules__head" },
      task.columns.map((column) => el("span", null, column)),
    );

    const rows = task.options.map((option) =>
      el(
        "button",
        {
          class: "cs-rules__row",
          type: "button",
          dataset: { option: option.id },
          onclick: () => answer(option.id),
        },
        option.cells.map((cell) => el("span", null, cell)),
      ),
    );

    return el(
      "div",
      { class: "cs-rules", role: "group", "aria-label": "Правила межсетевого экрана" },
      el("div", { class: "cs-rules__scroll" }, head, rows),
    );
  }

  function renderLog(task) {
    return el(
      "div",
      { class: "cs-log", role: "group", "aria-label": "Фрагмент лога SSH" },
      el(
        "div",
        { class: "cs-log__bar" },
        el("span", { class: "cs-log__dots" }, el("i"), el("i"), el("i")),
        el("span", { class: "cs-log__file" }, "var/log/auth.log"),
        el("span", { class: "cs-log__badge" }, "live tail"),
      ),
      el(
        "div",
        { class: "cs-log__lines" },
        task.lines.map((line) =>
          el(
            "button",
            {
              class: "cs-log__line",
              type: "button",
              dataset: { option: line.id },
              onclick: () => answer(line.id),
            },
            el("span", { class: "cs-log__ts" }, line.ts),
            el("span", { class: "cs-log__text" }, line.text),
          ),
        ),
      ),
    );
  }

  function renderChoices(task) {
    return el(
      "div",
      { class: "cs-choices", role: "group", "aria-label": "Варианты ответа" },
      task.options.map((option) =>
        el(
          "button",
          {
            class: "cs-choice",
            type: "button",
            dataset: { option: option.id },
            onclick: () => answer(option.id),
          },
          el("span", { class: "cs-choice__radio", "aria-hidden": "true" }),
          el(
            "span",
            { class: "cs-choice__text" },
            el("strong", null, option.label),
            el("span", { class: "cs-choice__note" }, option.note),
          ),
        ),
      ),
    );
  }

  function markOptions(task, selectedId) {
    taskHost.querySelectorAll("[data-option]").forEach((node) => {
      const id = node.dataset.option;
      node.disabled = true;
      if (id === task.correctId) node.classList.add("is-correct");
      else if (id === selectedId) node.classList.add("is-wrong");
      else node.classList.add("is-dim");
    });
  }

  function answer(optionId) {
    if (phase !== "question") return;

    const task = currentTask();
    const evaluation = evaluateTask(task, optionId);
    const result = { correct: evaluation.correct, hintUsed, timedOut: false };

    results[taskIndex] = result;
    phase = "answered";
    markOptions(task, optionId);
    taskHost.querySelectorAll(".cs-card__tools .cs-btn").forEach((button) => {
      button.disabled = true;
    });
    showFeedback(task, evaluation, result);
    updateHud();
  }

  function showFeedback(task, evaluation, result) {
    const isLast = taskIndex + 1 >= CTF_TASKS.length;
    const points = scoreTask(result);

    feedbackHost.replaceChildren(
      el(
        "div",
        { class: `cs-feedback ${evaluation.correct ? "is-ok" : "is-bad"}`, role: "status" },
        el(
          "div",
          { class: "cs-feedback__head" },
          icon(evaluation.correct ? "check" : "cross", "cs-feedback__icon"),
          el("strong", null, evaluation.correct ? "Верно" : "Неверно"),
        ),
        el("p", { class: "cs-feedback__text" }, evaluation.explain),
        el(
          "div",
          { class: "cs-feedback__foot" },
          el("span", { class: "cs-feedback__points" }, `+${points} баллов`),
          el(
            "button",
            {
              class: "cs-btn cs-btn--primary cs-btn--sm",
              type: "button",
              onclick: () => nextTask(),
            },
            isLast ? "Показать результат" : "Следующая задача",
            icon("arrow", "cs-btn__icon"),
          ),
        ),
      ),
    );
  }

  function nextTask() {
    if (phase !== "answered") return;
    taskIndex += 1;
    if (taskIndex >= CTF_TASKS.length) {
      renderResult();
      return;
    }
    renderTask();
  }

  function renderResult(reason) {
    phase = "result";
    stopTick();
    feedbackHost.replaceChildren();

    const summary = summarizeResults(results);
    const recommended = COURSES.find((course) => course.id === summary.recommended) || COURSES[0];
    const strong = summary.percent >= 85;
    const recommendationText = strong
      ? "Сильный результат: можно сразу пробовать стажировку. Для углубления — программа «" +
        recommended.title +
        "»."
      : "Рекомендуем программу «" + recommended.title + "». После неё тема «" +
        summary.weakest.label +
        "» перестанет быть сложной.";

    taskHost.replaceChildren(
      el(
        "div",
        { class: "cs-result" },
        el("p", { class: "cs-kicker" }, reason || "оценка инженерных навыков"),
        el(
          "div",
          { class: "cs-result__score" },
          el("strong", null, String(summary.score)),
          el("span", null, `/ ${summary.max}`),
        ),
        el("h4", { class: "cs-result__level" }, summary.level.title),
        el("p", { class: "cs-result__note" }, summary.level.note),
        el(
          "ul",
          { class: "cs-skills" },
          summary.skills.map((skill) =>
            el(
              "li",
              { class: "cs-skill" },
              el(
                "div",
                { class: "cs-skill__head" },
                el("span", null, skill.label),
                el("span", null, `${skill.value}%`),
              ),
              el(
                "div",
                { class: "cs-skill__bar" },
                el("span", { class: "cs-skill__fill", style: { width: `${skill.value}%` } }),
              ),
            ),
          ),
        ),
        el(
          "ul",
          { class: "cs-review" },
          results.map((result, index) =>
            el(
              "li",
              { class: `cs-review__item${result?.correct ? " is-ok" : " is-bad"}` },
              icon(result?.correct ? "check" : "cross", "cs-review__mark"),
              el("span", { class: "cs-review__title" }, CTF_TASKS[index].title),
              el(
                "span",
                { class: "cs-review__score" },
                result?.correct ? `+${scoreTask(result)}` : "0",
              ),
            ),
          ),
        ),
        el(
          "div",
          { class: "cs-cta" },
          el(
            "div",
            { class: "cs-cta__copy" },
            el("p", { class: "cs-cta__eyebrow" }, "продолжение в Академии"),
            el(
              "h5",
              { class: "cs-cta__title" },
              strong ? "Следующий шаг — практика в команде" : "Подтяните слабый навык на практике",
            ),
            el("p", { class: "cs-cta__text" }, recommendationText),
          ),
          el(
            "div",
            { class: "cs-cta__actions" },
            navLink(opts.registerUrl, "Записаться на стажировку", "cs-btn cs-btn--accent"),
            navLink(opts.programsUrl, "Все программы", "cs-btn cs-btn--ghost-light"),
          ),
        ),
        el(
          "div",
          { class: "cs-result__foot" },
          el(
            "button",
            {
              class: "cs-btn cs-btn--ghost cs-btn--sm",
              type: "button",
              onclick: () => resetAll(),
            },
            icon("restart", "cs-btn__icon"),
            "Пройти заново",
          ),
          el("span", { class: "cs-result__hint" }, "3 задачи · 3 минуты · без регистрации"),
        ),
      ),
    );

    updateHud();
  }

  function resetAll() {
    stopTick();
    phase = "question";
    taskIndex = 0;
    results = new Array(CTF_TASKS.length).fill(null);
    hintUsed = false;
    timeLeft = CTF_TIME_LIMIT;
    renderTask();
    if (active) startTick();
  }

  function navLink(href, label, className) {
    return el(
      "a",
      {
        class: className,
        href,
        onclick: (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
          event.preventDefault();
          opts.navigate(href);
        },
      },
      el("span", null, label),
      icon("arrow", "cs-btn__icon"),
    );
  }

  renderTask();

  return {
    activate() {
      active = true;
      if (phase !== "result") startTick();
    },
    deactivate() {
      active = false;
      stopTick();
    },
    reset: resetAll,
    destroy() {
      disposed = true;
      stopTick();
    },
  };
}
