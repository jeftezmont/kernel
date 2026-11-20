// Footer verse of the day (one per weekday) from /verses.json, linked to BibleGateway.
// The HTML ships with the same verse so the footer works without JavaScript or the network.
type Verses = { version: string; verses: { ref: string }[] };

export function loadVerse(link: HTMLAnchorElement | null) {
  if (!link) return;
  fetch("/verses.json")
    .then((r) => r.json() as Promise<Verses>)
    .then((d) => {
      const v = d.verses[new Date().getDay() % d.verses.length];
      if (!v) return;
      link.href = `https://www.biblegateway.com/passage/?search=${encodeURIComponent(v.ref)}&version=${d.version}`;
      link.querySelector(".ref")!.textContent = `${v.ref} · ${d.version} ↗`;
    })
    .catch(() => {});
}
