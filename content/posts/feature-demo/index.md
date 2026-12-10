---
title: "Feature Demo"
date: 2026-12-11T01:37:56+05:30
draft: true
description: "Everything a post on this site can do, with source to copy from."
tags: ["demo", "reference"]
math: true
---

This draft shows everything a post can do. Open `content/posts/feature-demo/index.md` next to the page to see how each part is written. It stays off the live site as long as `draft: true` is set.

## Text

You can write **bold**, *italic*, ~~struck out~~, and `inline code`. Here is [a link to another site](https://gohugo.io/) and [a link to the About page](/about/).

Press Enter twice to start a new paragraph. Straight quotes and dashes are tidied up automatically: "like this" -- and this.

## Headings

Start at `##`, because the title is already the top heading. Hover over a heading to get a `#` link to that section.

### A smaller heading

Use `###` inside a section. Only `##` headings appear in the table of contents, which shows up once a post has three of them.

## Lists

- A bullet point
- Another one
  - A nested point
  - And its sibling
- Back to the top level

1. First step
2. Second step
3. Third step

- [x] A finished task
- [ ] One still to do

## Quotes

> Well-typed programs cannot go wrong.
> 
> Robin Milner

## Callouts

Start a quote with `[!NOTE]` to set it apart from the text.

> [!NOTE]
> Something worth pointing out.

> [!WARNING]
> Something that could trip the reader up.

Any word works as the label, so use `[!DEFINITION]`, `[!THEOREM]`, `[!LEMMA]`, or `[!EXAMPLE]` for math. Text after the label becomes the name.

> [!DEFINITION] Interval
> The interval \([a, b]\) stands for every integer \(x\) with \(a \le x \le b\).

> [!THEOREM] Interval addition is sound
> If \(x \in [a, b]\) and \(y \in [c, d]\), then
>
> $$
> x + y \in [a + c,\; b + d].
> $$

> [!PROOF]
> We have \(a \le x \le b\) and \(c \le y \le d\). Adding them gives \(a + c \le x + y \le b + d\).

A proof closes with a small square. Add `-` after the label to fold it, so readers can try it themselves first.

> [!LEMMA] Constants are exact
> The interval \([c, c]\) contains only \(c\).

> [!PROOF]-
> If \(c \le x \le c\), then \(x = c\).

> [!EXAMPLE]
> If \(x \in [0, 7]\), then \(x + 1 \in [1, 8]\).

## Code

Name the language after the opening fence to get highlighting. Every block has a Copy button.

```cpp
#include <cstdint>

// Smallest and largest value that x can hold.
struct Interval {
    std::int64_t lo = 0;
    std::int64_t hi = 0;

    bool contains(std::int64_t x) const { return lo <= x && x <= hi; }
};
```

Add `{linenos=inline}` after the language for line numbers. They are left out when the code is copied.

```python {linenos=inline}
def add(a, b):
    """Add two intervals."""
    return (a[0] + b[0], a[1] + b[1])

print(add((0, 7), (1, 1)))  # (1, 8)
```

Use `text` for output that needs no highlighting:

```text
$ hugo server -D
Web Server is available at http://localhost:1313/
```

## Math

Math needs `math: true` at the top of the file. Inline math sits inside a sentence, such as \(x \in [0, 7]\) or \(O(n \log n)\).

Display math gets its own line:

$$
[a, b] + [c, d] = [a + c,\; b + d]
$$

Several lines can be aligned:

$$
\begin{aligned}
\sum_{i=1}^{n} i &= 1 + 2 + \cdots + n \\
                 &= \frac{n(n+1)}{2}
\end{aligned}
$$

## Tables

Colons in the second row set the alignment.

| Expression | Interval | Possible values |
| :--- | :---: | ---: |
| `x & 7` | [0, 7] | 8 |
| `x & 4` | [0, 4] | 2 |
| `x & 1` | [0, 1] | 2 |

## Images

Keep images in the same folder as the post, and describe them in the square brackets for people who can't see them. Text in quotes after the filename becomes the caption.

![A number line from 0 to 8 with the interval from 2 to 6 highlighted](interval.svg "The interval \([2, 6]\). The value of `x` could be any point on the green line.")

## Footnotes

Footnotes suit sources and side remarks.[^cousot] They are collected at the end of the post.

[^cousot]: Patrick Cousot and Radhia Cousot introduced abstract interpretation in 1977.

## Dividers

Three dashes on their own line draw a divider.

---

Tags appear under the title, and links to the previous and next posts appear below once there is more than one post.
