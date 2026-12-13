import { createContext, useContext } from "react";

/**
 * Состояние админки. Полный набор полей задаёт AdminApp; тип намеренно
 * широкий, чтобы экраны не дублировали описание всего стора.
 */
export const AdminContext = createContext<any>(null);

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) {
    throw new Error("useAdmin использован вне AdminContext");
  }
  return value;
}
