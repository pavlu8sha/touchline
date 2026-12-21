import type { T } from "./Editor";
const store = "touchline.v2";
/** In-app replacement for confirm(). Resolves false if the library changed
    while the question was open, because the caller's data is stale by then. */
export function ask(
  t: T,
  question: string,
  yes = "Продолжить|Continue",
  danger = false,
): Promise<boolean> {
  const before = localStorage.getItem(store);
  const box = document.createElement("dialog");
  box.className = "ask";
  const text = document.createElement("p");
  text.textContent = t(question);
  const row = document.createElement("div");
  const no = document.createElement("button"),
    ok = document.createElement("button");
  no.textContent = t("Отмена|Cancel");
  ok.textContent = t(yes);
  ok.className = danger ? "danger" : "lime";
  row.append(no, ok);
  box.append(text, row);
  document.body.append(box);
  return new Promise((resolve) => {
    let answer = false;
    no.addEventListener("click", () => box.close());
    ok.addEventListener("click", () => {
      if (localStorage.getItem(store) !== before) {
        text.textContent = t(
          "Данные обновились в другом окне. Закройте вопрос и повторите.|Data changed in another window. Close this and try again.",
        );
        ok.remove();
        return;
      }
      answer = true;
      box.close();
    });
    box.addEventListener("click", (e) => {
      if (e.target === box) box.close();
    });
    /* The app dialog underneath must not react to this one closing. */
    box.addEventListener("cancel", (e) => e.stopPropagation());
    box.addEventListener("close", () => {
      box.remove();
      resolve(answer);
    });
    box.showModal();
    (danger ? no : ok).focus();
  });
}
