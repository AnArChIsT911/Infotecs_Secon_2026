import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { createCyberSandbox } from "./engine.js";
import "./sandbox.css";

type SandboxApp = { destroy: () => void };

/**
 * React-мост: движок живёт в изолированном DOM-контейнере.
 * Плюсы: движок не зависит от React, его можно проверить standalone,
 * а жизненный цикл (таймеры, анимации) честно закрывается в cleanup.
 */
export default function CyberSandbox() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let app: SandboxApp | null = null;

    try {
      app = createCyberSandbox(host, {
        navigate: (path: string) => navigate(path),
        registerUrl: "/auth/register",
        programsUrl: "/grants",
      });
    } catch (error) {
      // Ошибка в интерактиве не должна ронять всю главную страницу.
      console.error("[CyberSandbox] не удалось смонтировать практикум", error);
      host.replaceChildren();
      const fallback = document.createElement("p");
      fallback.className = "cs-fallback";
      fallback.textContent =
        "Практикум временно недоступен. Обновите страницу или загляните позже.";
      host.append(fallback);
      return undefined;
    }

    return () => app?.destroy();
  }, [navigate]);

  return <div className="cs-host" ref={hostRef} />;
}
