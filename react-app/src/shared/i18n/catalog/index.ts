/**
 * Английский словарь интерфейса.
 *
 * Словарь собран из тематических модулей, чтобы разные части сайта можно
 * было переводить и проверять независимо. Ключ — русская строка из разметки.
 * При совпадении ключей побеждает модуль, подключённый позже.
 */
import shell from "./shell";
import ui from "./ui";
import content from "./content";
import meta from "./meta";
import home from "./home";
import pagesEducation from "./pages-education";
import pagesCompany from "./pages-company";
import auth from "./auth";
import tools from "./tools";

const catalog: Record<string, string> = {
  ...shell,
  ...ui,
  ...content,
  ...meta,
  ...home,
  ...pagesEducation,
  ...pagesCompany,
  ...auth,
  ...tools,
};

export default catalog;
