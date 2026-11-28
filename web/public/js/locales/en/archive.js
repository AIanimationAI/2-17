import { empty, h, icon, label, main, pathFor, t, title } from "../../common.js";
import { reveal } from "../../motion.js";
export function archive(d) {
    title("Archive");
    main.className = "archive-directory";
    const sections = [
        ["/fiction", t.fiction, "Original stories and folklore", "book"],
        ["/cases", t.cases, "Dossiers, timelines and sources", "folder"],
        ["/brief", t.brief, "The latest updates to case files", "news"],
    ];
    const items = [
        ...d.stories.map(s => ({
            title: s.title, kind: s.label, detail: s.genre, url: pathFor("story", s.id),
            search: [s.title, s.genre, s.label, s.deck].join(" ").toLowerCase(),
        })),
        ...d.cases.map(c => ({
            title: c.title, kind: label(c), detail: c.stage, url: pathFor("case", c.id),
            search: [c.title, c.docket, c.topic, c.stage, c.happened, label(c), "case files"].join(" ").toLowerCase(),
        })),
    ];
    main.innerHTML = `<div class="archive-index">
    <h1>Archive</h1>
    <div class="search-area">
      <form class="archive-search" role="search">
        <input id="archive-query" type="search" aria-label="Search stories and cases" aria-controls="archive-results" placeholder="Search stories and cases" autocomplete="off">
        <button aria-label="Search" type="submit">${icon("search")}</button>
      </form>
      <div class="suggestions" role="group" aria-label="Suggested topics" hidden>
        ${["Coastal gothic", "Folklore", "Public records"].map(q => `<button type="button" data-query="${q}">${q}</button>`).join("")}
      </div>
    </div>
    <nav class="archive-folders" aria-label="Archive sections">
      ${sections.map(([url, name, description, symbol]) => `
        <a href="${url}" aria-labelledby="name-${symbol}" aria-describedby="desc-${symbol}">
          ${icon(symbol)}<span><strong id="name-${symbol}">${h(name)}</strong>
          <small id="desc-${symbol}">${h(description)}</small></span>${icon("chevron")}
        </a>`).join("")}
    </nav>
    <section class="archive-matches" aria-labelledby="result-title" hidden>
      <div class="shelf-head"><h2 id="result-title">Search results</h2>
      <button class="text-button" id="clear-query">Clear search</button></div>
      <div id="archive-results"></div>
    </section>
    <p class="sr" aria-live="polite" role="status" id="search-count"></p>
  </div>`;
    const search = main.querySelector(".search-area");
    const input = search.querySelector("input");
    const hints = search.querySelector(".suggestions");
    const folders = main.querySelector(".archive-folders");
    const matches = main.querySelector(".archive-matches");
    const results = matches.querySelector("#archive-results");
    const count = main.querySelector("#search-count");
    function refresh() {
        const query = input.value.trim();
        const url = new URL(location.href);
        if (query)
            url.searchParams.set("q", query);
        else
            url.searchParams.delete("q");
        if (url.href !== location.href)
            history.replaceState(history.state, "", url);
        folders.hidden = Boolean(query);
        matches.hidden = !query;
        const found = query ? items.filter(item => item.search.includes(query.toLowerCase())) : [];
        results.innerHTML = found.map(item => `<a class="archive-match" href="${item.url}">
      <span><small>${h(item.kind)}</small><strong>${h(item.title)}</strong></span>
      <span class="match-detail">${h(item.detail)}</span></a>`).join("") ||
            (query ? empty("No matching titles", "Try another title, topic, or case status.") : "");
        count.textContent = query ? `${found.length} ${found.length === 1 ? "result" : "results"}` : "";
    }
    function suggest() {
        const open = !input.value.trim();
        const entering = hints.hidden && open;
        hints.hidden = !open;
        if (entering)
            reveal(hints, true);
    }
    input.value = new URL(location.href).searchParams.get("q") || "";
    refresh();
    input.onfocus = input.onclick = suggest;
    input.oninput = () => { refresh(); suggest(); };
    search.onsubmit = event => {
        event.preventDefault();
        input.focus();
        hints.hidden = true;
        refresh();
    };
    search.addEventListener("focusout", event => {
        if (!search.contains(event.relatedTarget))
            hints.hidden = true;
    });
    document.addEventListener("pointerdown", event => {
        if (!search.contains(event.target))
            hints.hidden = true;
    });
    search.addEventListener("keydown", event => {
        if (event.key === "Escape" && !hints.hidden) {
            event.preventDefault();
            input.focus();
            hints.hidden = true;
        }
    });
    hints.querySelectorAll("button").forEach(button => {
        button.onclick = () => {
            input.value = button.dataset.query;
            refresh();
            input.focus();
            hints.hidden = true;
            reveal(results, true);
        };
    });
    main.querySelector("#clear-query").onclick = () => {
        input.value = "";
        refresh();
        input.focus();
        hints.hidden = true;
    };
}
