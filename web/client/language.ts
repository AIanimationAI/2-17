// The public edition is English. Saved recordings keep their own narration locale.
export type Language = "en" | "ru";
export const language: Language = "en";
export const tagFor = (lang: Language) => lang === "ru" ? "ru-RU" : "en-US";

const url = new URL(location.href);
if (url.searchParams.has("ui")) {
  url.searchParams.delete("ui");
  history.replaceState(history.state, "", url);
}
document.documentElement.lang = language;

export function originalLanguage(text:string):Language {
  return (text.match(/[а-яё]/gi)||[]).length > (text.match(/[a-z]/gi)||[]).length ? "ru" : "en";
}
