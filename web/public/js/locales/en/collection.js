import { main, title, tag, back } from "../../common.js";
export function collection() {
    title("Collection preview");
    main.innerHTML =
        '<div class="reading-wrap">' +
            back("/fiction", "Fiction library") +
            '<header class="article-head">' +
            tag("FICTION") +
            '<h1>The Small Hours</h1><p class="deck">A proposed one-time collection of three original stories from 2:17.</p></header><section class="panel"><h2>Inside the collection</h2><p>A lighthouse keeper watches a signal return across the bay. A porter looks after a glove at a vanished platform. A hotel clerk listens at the door of an empty room.</p><ol><li>The Last Light at Blackwater</li><li>Platform Nine, After Midnight</li><li>A Room Kept Open</li></ol><p><a class="section-link" href="/story/blackwater">Read the free sample</a></p></section><section class="case-section"><h2>Preview edition</h2><p>The planned full collection would be a single purchase. Pricing and availability are undecided. All three stories are open in this local prototype.</p><p><a class="section-link" href="/brief">Read the free Weekly Brief</a></p></section></div>';
}
