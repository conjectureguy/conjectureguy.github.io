---
title: "Abstract Interpretation in the eBPF Verifier"
date: 2026-12-12T01:35:42+05:30
draft: false
description: "How the Linux eBPF verifier uses abstract interpretation, with intervals and tristate numbers, to prove programs safe before they run."
tags: ["fpl", "ebpf"]
math: true
credit: "This article is based on the talk given by [Dr. Srinivas Narayana](https://people.cs.rutgers.edu/~sn624/) at the [PL Winter School](https://fplaunchpad.org/winter-school-2026/) by FP Launchpad. You can find recordings of all the lectures along with slides [here](https://fplaunchpad.org/winter-school-2026/#ebpf)."
---

## What is eBPF?

Suppose you want to add some custom functionality to the Linux kernel that isn't already available. One option would be to implement this functionality directly in the kernel. However, getting new functionality merged into the Linux kernel is no easy task. The kernel is a very sensitive piece of software, and any proposed changes have to go through extensive discussions, code reviews, testing, and approvals from the relevant maintainers.

Luckily for us, there's another option: **eBPF**.

eBPF stands for Extended Berkeley Packet Filter (a very weird name, I agree!). It allows us to run small, specialised programs inside the kernel. We can load these programs into the kernel and attach them to specific hooks or events. Whenever the corresponding event occurs, the kernel executes our eBPF program.

Naturally, allowing arbitrary code to run inside the kernel would be a terrible idea. A buggy program (intentionally or unintentionally written) could do some really bad things! It could access invalid memory, corrupt kernel data, or even crash the entire system.

This is where the **eBPF Verifier** comes in. Before allowing an eBPF program to execute, the kernel runs it through the verifier, which performs various static checks to ensure that the program satisfies certain safety requirements.

![eBPF Block Diagram](ebpf_architecture.svg)

## Why do we need an eBPF Verifier?

Unlike normal applications (user-space programs), which run in a relatively isolated environment, a buggy eBPF program can potentially affect the entire system.

Consider a few scenarios:

1. **Invalid memory access:** What if an eBPF program tries to read or write memory outside the bounds of an object? It could potentially corrupt kernel data or expose sensitive information.
2. **Uninitialised memory:** What if a program tries to read a variable that hasn't been initialised? This could result in unpredictable behaviour or leak information.
3. **Unbounded execution:** What if an eBPF program gets stuck in an infinite loop? It could consume CPU resources indefinitely and freeze the system.
4. **Invalid pointer usage:** What if a program tries to dereference a pointer that could potentially be `NULL`?

These are some scenarios where things could go wrong. This is why we have a verifier: to prevent stuff like this from happening.

The verifier analyses an eBPF program *before* allowing it to execute. It checks whether the program satisfies various safety requirements, some of which we saw above.

## How does the verifier work?

The verifier performs static analysis on the eBPF bytecode, i.e. it doesn't actually execute the program with some input and see what happens.

An eBPF program, when loaded into the kernel, is essentially a sequence of instructions operating on registers and memory. The verifier analyses these instructions and keeps track of the state of the program as it goes along.

So, what is a *state*?

At any given point in the program, the registers and stack slots can hold different values. The verifier maintains information about these registers and stack slots. For example:

- Is a register initialised?
- Does it hold a normal scalar value or a pointer?
- If it holds a scalar, what is the set of possible values it can take?
- If it holds a pointer, what kind of pointer is it? Is it safe to dereference?

Let's consider a simple example:

```c
value = bpf_map_lookup_elem(&my_map, &key);

if (value == NULL)
    return 0;

return *value;
```

The `bpf_map_lookup_elem()` helper looks up an element in an eBPF map and returns a pointer to its value. However, the lookup might fail, in which case it returns `NULL`.

So, when the verifier encounters this helper call, it knows that `value` could either be a valid pointer to a map value or `NULL`.

Now, when it encounters the condition `value == NULL`, it needs to consider two possible execution paths:

**Path 1: `value == NULL`**

The condition is true, so the program returns immediately. No pointer dereference happens here.

**Path 2: `value != NULL`**

The condition is false. The verifier now knows that `value` is a valid pointer to a map value. Therefore, dereferencing it is allowed.

Notice what's happening here? The verifier is not actually executing the program and waiting to see whether the map lookup succeeds. It's reasoning about the different possibilities and keeping track of what it knows about the program at each point.

This is essentially how it works. As it encounters different instructions, it updates its knowledge about registers and stack slots. Whenever it encounters a conditional branch, it considers the possible paths and updates the program state accordingly.

It also checks whether every operation is valid given the current state. For example, if a program tries to dereference a pointer that might still be `NULL`, the verifier will reject it.

Of course, exploring every possible execution path independently could get very expensive, especially when a program has many branches and loops. The verifier uses techniques such as state pruning and state merging to avoid repeating unnecessary analysis. It also places limits on the amount of work it performs during verification.

Once the analysis is complete, the verifier either accepts or rejects the program based on whether it could establish the required safety properties.

Now, there's one particularly interesting thing about how the verifier keeps track of register values.

**It doesn't actually enumerate every possible value that a register could hold. Instead, it maintains an approximation of the possible values.**

And this is where *Abstract Interpretation* comes into the picture!


## Abstract Interpretation

Let's start with a small example. Say we have an array of 100 integers, and a variable `x` that we know is somewhere between 50 and 100:

```c
int arr[100];
// x is somewhere between 50 and 100
x = x - 10;
y = arr[x];
```

Now, we ask ourselves if `x` is a valid index and is within bounds. To answer that, we need to know every value `x` could hold when we reach that line.

One way is to try them all: take 50, 51, ..., 100, subtract 10 from each, and check that every result is a valid index. This works when there are only a few values, but a register holds a 64-bit number, in which case we may end up checking \(2^{64}\) values. That would take ages!

This is where Abstract Interpretation steps in. Instead of keeping the exact set of values, we keep a compact *summary* of that set, called an **abstract value**. In our example, we can summarise `x` with an interval:

- Before the subtraction, \(x \in [50, 100]\).
- After `x = x - 10`, \(x \in [40, 90]\).
- \([40, 90]\) fits inside the valid indices \([0, 99]\), so the access is safe.

We proved the access safe without looking at a single concrete value. In a nutshell:

1. **Abstract domain:** pick a compact way to describe a set of values (e.g. intervals).
2. **Abstract operators:** for every instruction (add, subtract, AND, shift, and so on), work out how it changes an abstract value, *directly*, without going back to the concrete values.
3. **Run the program on abstract values** instead of real ones, and check every operation for safety along the way.

### Concrete and abstract worlds

Let's now give names to these worlds like the *Nether* and *Overworld* in Minecraft.

In the **concrete world**, a variable is described by the exact set of values it can take, like \(\{1, 3, 5, 7\}\). In the **abstract world**, it's described by an abstract value, like the interval \([1, 7]\).

Two functions connect these worlds (think of them as *Nether portals*):

- **Abstraction (\(\alpha\))** takes a set of values and gives back the smallest abstract value that covers it. For intervals, \(\alpha(S) = [\min S, \max S]\), so \(\alpha(\{1, 3, 5, 7\}) = [1, 7]\).
- **Concretisation (\(\gamma\))** goes the other way: it takes an abstract value and gives back every value it stands for. \(\gamma([1, 7]) = \{1, 2, 3, 4, 5, 6, 7\}\).

![The set {1, 3, 5, 7} is abstracted to the interval [1, 7], which concretises back to {1, 2, ..., 7}](alpha-gamma.svg "Going to the abstract world and back.")

Notice that the round trip loses information. We started with four values and came back with seven. This is the cost we pay by moving to the abstract world, but we are fine with it as long as values only ever get **added** to the set and never lost. You can think of a round trip as some sort of over-approximation of the original set. Now, it's time to look at some properties.

### Sound, precise, or neither

> [!DEFINITION] Sound abstraction
> An abstract value \(a\) is a sound abstraction of a set of values \(S\) if \(S \subseteq \gamma(a)\).
>
> In words: the abstract value covers *every* value the program could actually produce and possibly some extra ones too.

Let's go back to the array example. The real values of `x` lie between 40 and 90. Here are three different abstract values the verifier could end up with:

![Three abstractions of x compared with the array bounds](sound-precise.svg "Only the first abstraction is both sound and precise.")

1. **\([40, 90]\): sound and precise.** It covers every real value and nothing more. It fits within the array bounds, so the verifier accepts the program. This is what we want.
2. **\([-10, 200]\): sound, but too coarse.** It still covers every real value, making it a sound abstraction. But perhaps we have over-approximated too much since the verifier will reject the program. You as a developer obviously do not want this as it may get annoying.
3. **\([50, 80]\): unsound.** It's missing some real values (40 to 49, and 81 to 90). The verifier will accept this since the interval lies completely inside the bounds of the array, but the abstraction misses some values, making the verifier useless in some sense.

So a sound analysis **over-approximates**: it may include values that can never happen, but it never leaves out a value that can.

Our goal is to come up with the *smallest* sound over-approximation, the abstract value that covers all the real values and as few extras as possible. That's what we mean by **optimal precision**.

> [!NOTE]
> We must also ensure the analysis is fast. This is because the verifier runs every time a program is loaded, which may add some potential overhead if not fast enough.

### Abstract operators

Now, given the abstraction function and concretisation function, we need to know how an operation in the concrete world changes things in the abstract world. Thus, for every concrete operation (like `+` on integers), we need a matching **abstract operator** that works on abstract values.

> [!DEFINITION] Sound abstract operator
> An abstract operator \(g\) is a sound abstraction of a concrete operator \(f\) if, for all abstract values \(P\) and \(Q\),
>
> $$
> \{ f(p, q) \mid p \in \gamma(P),\; q \in \gamma(Q) \} \subseteq \gamma(g(P, Q)).
> $$

For any operator, we can find the *best* possible abstract operator. It is given by: \(\alpha \circ f \circ \gamma\). It can be proved that this operator is always sound and optimally precise, but there's a problem: to find this operator, we need to go back to the concrete world, apply the operator there and come back to the abstract world. The core issue lies in going back to the concrete world and applying the operator there since the number of values in the concrete world can be huge as we saw earlier.

So, most of the work lies in finding a clever, sound abstraction (if lucky, the optimal one itself) and an algorithm which works directly on the abstract values themselves.

Let's now look at the two abstract domains the eBPF verifier relies on most heavily.

### Intervals

This one's pretty simple. An abstract value is a pair \([a, b]\) with \(a \le b\), which represents every integer between \(a\) and \(b\):

$$
\gamma([a, b]) = \{x \mid a \le x \le b\}, \qquad \alpha(S) = [\min S,\; \max S]
$$

Coming to the abstract operators. What's the interval for \(x + y\), if \(x \in [a, b]\) and \(y \in [c, d]\)? The obvious answer is

$$
[a, b] + [c, d] = [a + c,\; b + d].
$$

For mathematical integers, that's correct and optimal. But registers aren't mathematical integers. A `u32` wraps around when it overflows: \(2^{32} - 1\) plus 1 is 0. Is the formula still right?

Not quite. Here's a sound and optimal version of interval addition for `u32`:

```c
struct interval { u32 lo, hi; };

struct interval interval_add(struct interval x, struct interval y)
{
    u32 lo = x.lo + y.lo;           // wraps around on overflow
    u32 hi = x.hi + y.hi;
    bool lo_overflows = lo < x.lo;  // the sum wrapped around
    bool hi_overflows = hi < x.hi;

    if (hi_overflows && !lo_overflows)
        return (struct interval){ 0, U32_MAX };
    return (struct interval){ lo, hi };
}
```

You may try to figure out why this works by checking a few cases.

Intervals are great when the operations we perform are arithmetic, but fall apart when we perform any bitwise operations (which are pretty common). Suppose `x` is always one of \(\{8, 10, 12, 14\}\). The best interval is \([8, 14]\), which also lets in 9, 11 and 13. There is no way for us to represent stuff like "`x` is even" using just intervals.

That's why the verifier keeps a second domain alongside intervals.

### Tristate Numbers

A **tristate number** (tnum) tracks what is known about each individual *bit* of a value. Each bit is one of three things:

- `0`: known to be 0
- `1`: known to be 1
- `μ`: unknown, could be either

A tnum with \(n\) such "trits" tracks an \(n\)-bit variable. Some examples:

- `011μ` stands for \(\{0110, 0111\}\), i.e. \(\{6, 7\}\).
- `1μμ0` stands for \(\{1000, 1010, 1100, 1110\}\), i.e. \(\{8, 10, 12, 14\}\). Note that tnums can capture facts like "the number is even".

In the Linux kernel, a tnum is stored as two numbers, a `value` and a `mask`:

```c
struct tnum {
    u64 value;  // the known bits
    u64 mask;   // 1 = this bit is unknown
};
```

A `1` in the mask means that bit is unknown. Wherever the mask is `0`, the bit is known, and `value` holds what it is.

![The tnum 1μμ0 stored as value 1000 and mask 0110, standing for 8, 10, 12 and 14](tnum.svg "The tnum 1μμ0 and what it stands for.")

The two functions connecting the worlds are simple:

- **\(\gamma\):** a number `x` belongs to tnum `t` if its known bits match, i.e. `(x & ~t.mask) == t.value`.
- **\(\alpha\):** given a set of numbers, a bit is known to be 1 if it's 1 in all of them, known to be 0 if it's 0 in all of them, and unknown otherwise. So `value` is the AND of all the numbers, and `mask` is the OR of all of them XOR'd with the AND.

\[
\text{value} = \bigwedge_{x \in S} x
\]

\[
\text{mask} = \left( \bigvee_{x \in S} x \right) \oplus \left( \bigwedge_{x \in S} x \right)
\]

Like intervals, tnums over-approximate. The set \(\{1, 2\}\) is \(\{01, 10\}\) in binary. Both bits differ, so the best tnum is `μμ`, which also lets in 0 and 3. Hence, there is no objectively better domain; each one has its own advantages.

#### Bitwise operators are easy

For bitwise operations, tnums work beautifully, because each bit of the result depends only on the same bit of the inputs. Take AND: a result bit is known to be 1 if both input bits are known to be 1, known to be 0 if *either* input bit is known to be 0, and unknown otherwise. Here's the kernel's implementation:

```c
struct tnum tnum_and(struct tnum a, struct tnum b)
{
    u64 alpha, beta, v;

    alpha = a.value | a.mask;   // bits that *might* be 1 in a
    beta = b.value | b.mask;    // bits that *might* be 1 in b
    v = a.value & b.value;      // bits that are *definitely* 1 in both
    return TNUM(v, alpha & beta & ~v);
}
```

OR, XOR and shifts are similarly straightforward.

#### Arithmetic is hard

Addition is not so easy, because of carries. Let's try `011μ + 1μμ0` (4-bit):

- `011μ` is \(\{6, 7\}\) and `1μμ0` is \(\{8, 10, 12, 14\}\).
- The \(2 \times 4 = 8\) sums are 14, 16, 18, 20, 15, 17, 19 and 21.
- Wrapping around at 16 gives 14, 0, 2, 4, 15, 1, 3 and 5.
- Every bit varies across these, so the result is `μμμμ`.

That works, but for 64-bit tnums the number of pairs can be as large as \(2^{64} \times 2^{64}\). We need a better way to compute addition.

<!-- 
Here's an even more surprising one. Suppose only the last bit of `x` is unknown, and `y` is fully known:

```c
// x is 000μ, i.e. 0 or 1
y = 0b1111;
z = x + y;
// z is 1111 or 0000 (wrapped around)
``` -->

<!-- Just a *single* unknown bit in the input, and the result is `μμμμ`: nothing is known about `z`. If `x` is 1, the carry ripples through every bit. So an uncertain bit doesn't just affect its own position. It can make every bit above it uncertain too. -->

The kernel handles this with a neat algorithm:

```c
struct tnum tnum_add(struct tnum a, struct tnum b)
{
    u64 sm, sv, sigma, chi, mu;

    sm = a.mask + b.mask;
    sv = a.value + b.value;      // smallest sum: every unknown bit set to 0
    sigma = sm + sv;             // largest sum: every unknown bit set to 1
    chi = sigma ^ sv;            // bits where the carries could differ
    mu = chi | a.mask | b.mask;  // ...plus bits that were unknown to begin with
    return TNUM(sv & ~mu, mu);
}
```

The idea is to compute two sums: one where every unknown bit is 0, and one where every unknown bit is 1. Wherever these two sums differ, a carry *might* have changed that bit, so it's marked unknown. Any bit that was unknown in either input is also unknown. Everything else is known.

It's not obvious that this code is correct, or that it's as precise as possible for any number of bits. It is proven to be sound and optimal in [this paper](https://arxiv.org/abs/2105.05398).[^tnum-paper] The paper also includes an algorithm for computing the product of two tnums, but it is not optimal. Recent work has improved upon the precision, but it is still not optimal.[^tnum-mul]

> [!NOTE]
> My Rust implementation of tnums: [tnum-impl](https://github.com/conjectureguy/tnum-impl).

[^tnum-paper]: Harishankar Vishwanathan, Matan Shachnai, Srinivas Narayana and Santosh Nagarakatte. [Sound, Precise, and Fast Abstract Interpretation with Tristate Numbers](https://arxiv.org/abs/2105.05398). CGO 2022.

[^tnum-mul]: Nandakumar Edamana, Piyush P Kurur and Unnikrishnan Cheramangalath. [Improved Tristate Multiplication With Formalization in Rocq](https://arxiv.org/abs/2609.39009). 2026. Kernel patch: [bpf: Improve the general precision of tnum_mul](https://github.com/torvalds/linux/commit/1df7dad4d5c49335b72e26d833def960b2de76e3).

## Putting it all together

So far we've looked at intervals and tnums separately. For every scalar register, the verifier tracks a tnum *and* several intervals, all at once. Each domain is good at different things, and they keep helping each other out:

- **Tnum to interval:** if the top bits of a tnum are known to be 0, the value has an upper bound. A tnum of `00...0μμμ` means the value is between 0 and 7.
- **Interval to tnum:** if a value lies in \([0, 7]\), all bits above the lowest three must be 0.
- **Branches narrow things down:** after `if (x < 8)`, the verifier tightens the upper bound of `x` on the taken path, and that in turn can make more bits of the tnum known.

This exchange is called **refinement**. Here's a small example where it makes all the difference:

```c
u32 idx = input();   // could be anything
idx = idx & 7;       // keep only the lowest 3 bits
return arr[idx];     // arr has 8 elements
```

![idx & 7 gives a tnum of 00...0μμμ, which refines the range to [0, 7], so arr[idx] is safe](refinement.svg "The tnum learns which bits are zero, the interval turns that into a bound, and the bound proves the access safe.")

1. After `input()`, nothing is known: the tnum is all `μ`, and the interval is the full range.
2. The AND is a bitwise operation, which the tnum handles precisely: the top bits are now known to be 0, giving `00...0μμμ`. Intervals alone wouldn't know what to make of `& 7`.
3. The tnum refines the interval to \([0, 7]\).
4. The interval is what proves the bounds check: \(0 \le \text{idx} \le 7 < 8\). Safe!

Neither domain could have accepted this program on its own.

Branches can sharpen tnums too. Consider:

```c
x = 0b0001;
y = input();
if (y & 1)
    z = x + y;
```

Before the branch, `y` is `μμμμ`. Inside the branch, we know its lowest bit is 1, so `y` is `μμμ1`. Then `z = 0001 + μμμ1`. Both lowest bits are 1, so the lowest bit of the sum is definitely 0, and `tnum_add` gives `μμμ0`. We've learned that `z` is even, something an interval could never tell us.

The verifier is one big abstract interpreter. Besides intervals and tnums, it also tracks register *types* (scalar, map value pointer, possibly-`NULL` pointer...). That's how the `bpf_map_lookup_elem()` example at the start worked.

Making all of this sound, precise *and* fast is hard, and still an open problem. In the kernel, a subtle bug can mean a security hole, which is why proving the verifier's algorithms correct matters so much.
