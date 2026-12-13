/**
 * Сессия для публичных страниц: шапка сайта показывает «Личный кабинет»
 * вошедшему пользователю и «Войти» гостю.
 *
 * Запрос /api/auth/me делается один раз на загрузку страницы (кэш в api.ts),
 * поэтому переходы между разделами не дёргают сервер повторно, а вход и выход
 * сбрасывают кэш и обновляют подпись кнопки.
 */

import { useEffect, useState } from "react";
import { loadSessionUser, peekSessionUser } from "./api";

export function useSessionUser() {
  const cached = peekSessionUser();
  const [user, setUser] = useState<any>(cached);

  useEffect(() => {
    if (cached !== undefined) {
      setUser(cached);
      return undefined;
    }

    let alive = true;
    loadSessionUser().then((next) => {
      if (alive) setUser(next);
    });

    return () => {
      alive = false;
    };
  }, [cached]);

  return user || null;
}

export default useSessionUser;
