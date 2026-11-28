export const language = "en";
export const tagFor = (lang) => lang === "ru" ? "ru-RU" : "en-US";
const url = new URL(location.href);
if (url.searchParams.has("ui")) {
    url.searchParams.delete("ui");
    history.replaceState(history.state, "", url);
}
document.documentElement.lang = language;
export function originalLanguage(text) {
    return (text.match(/[а-яё]/gi) || []).length > (text.match(/[a-z]/gi) || []).length ? "ru" : "en";
}
