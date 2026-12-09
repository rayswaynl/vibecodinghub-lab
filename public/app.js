async function boot() {
  const root = document.getElementById("widgets");
  const res = await fetch("./widgets/manifest.json");
  const data = await res.json();
  root.innerHTML = "";
  for (const w of data.widgets || []) {
    const card = document.createElement("article");
    card.className = "card";
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `${w.slug} · door ${w.author}`;
    const h2 = document.createElement("h2");
    h2.textContent = w.title;
    const desc = document.createElement("p");
    desc.textContent = w.description;
    card.append(meta, h2, desc);
    root.append(card);
  }
}
boot();
