// Highlights the section being read in the side table of contents.
const links = [...document.querySelectorAll(".toc-side a")];
const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
let current = null;

function update() {
  const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  // The current section is the last one whose heading has reached the top of the window.
  const index = atBottom && scrollY > 0
    ? links.length - 1
    : headings.findLastIndex((heading) => heading && heading.getBoundingClientRect().top <= 120);
  const next = links[index] ?? null;
  if (next === current) return;
  current?.removeAttribute("aria-current");
  next?.setAttribute("aria-current", "true");
  current = next;
}

addEventListener("scroll", update, { passive: true });
addEventListener("resize", update);
update();
