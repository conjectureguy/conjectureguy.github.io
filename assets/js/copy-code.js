// Adds a "Copy" button to every code block.
for (const code of document.querySelectorAll(".article-content pre > code")) {
  // With line numbers in a table, the first cell holds only the numbers.
  if (code.querySelector(".lnt")) continue;

  const pre = code.parentElement;
  let block = pre.closest(".highlight");
  if (!block) {
    block = document.createElement("div");
    block.className = "highlight";
    pre.replaceWith(block);
    block.append(pre);
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-button";
  button.textContent = "Copy";
  button.setAttribute("aria-live", "polite");

  let timer;
  button.addEventListener("click", async () => {
    const source = code.cloneNode(true);
    source.querySelectorAll(".ln").forEach((number) => number.remove());
    try {
      await navigator.clipboard.writeText(source.textContent.trimEnd());
      button.textContent = "Copied";
    } catch {
      button.textContent = "Failed";
    }
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = "Copy"; }, 1500);
  });

  block.append(button);
}
