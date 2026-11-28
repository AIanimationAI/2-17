import { back, icon, main, title } from "../../common.js";

export function workbookLink(from: "brief" | "case" | "tonight") {
  const href = "/workbook?via=" + from;
  return `<aside class="workbook-link"><div><span class="archive-label">2:17 FIELD EDITIONS</span>
    <h2><a href="${href}">The Case File Workbook</a></h2>
    <p>Keep a source register and a timeline of your own.</p></div>
    <a class="section-link" href="${href}">See the sample</a></aside>`;
}
export function workbook() {
  title("The Case File Workbook");
  const via = new URLSearchParams(location.search).get("via") || "direct";
  const sampleUrl = "/samples/case-file-workbook.pdf?via=" + encodeURIComponent(via);
  main.innerHTML = `<div class="edition-product">${back("/brief", "Weekly Brief")}
    <div class="product-layout"><figure class="product-print"><img src="/art/workbook-cover.webp" width="450" height="638" alt="The Case File Workbook, first edition cover"></figure>
    <section class="product-description"><span class="tab-label">Field Editions</span><h1>The Case File Workbook</h1>
    <p class="deck">Turn a handful of public records into a timeline you can check.</p>
    <p>Start with a worked example, then use five reusable worksheets to log a source, trace an event, compare two accounts, record an open question and write a correction.</p>
    <div class="product-price"><strong>US$7</strong><span>Planned launch price · one-time purchase</span></div>
    <a class="ink-action" href="${sampleUrl}" download="217-case-file-sample.pdf">Download free sample ${icon("file")}</a>
    <small>2 pages · fillable PDF · no sign-up</small>
    <p class="product-status">Preview edition. Sales have not opened.</p></section></div>
    <section class="product-contents"><h2>Inside the edition</h2><dl>
    <div><dt>01–02</dt><dd><strong>A method for reading a case</strong><span>Keep the date of the event separate from the publication date.</span></dd></div>
    <div><dt>03</dt><dd><strong>The Blackwater Ledger</strong><span>A worked example using explicitly fictional training records.</span></dd></div>
    <div><dt>04–08</dt><dd><strong>Five reusable worksheets</strong><span>Fill the PDF on screen or print a fresh set for each file.</span></dd></div>
    </dl></section></div>`;
}
