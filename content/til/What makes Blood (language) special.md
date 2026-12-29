---
date: 2026-12-28
title: What makes Blood (language) special
tags: []
---
I've been learning about how languages work (from [some incredible work](https://craftinginterpreters.com/) by Robert Nystrom). At the same time, the [new language Blood](https://dev.blood-lang.org/) has taken over the discourse on X. I wanted to understand what makes Blood special, so I talked it through with Claude, going through each point of the pitch on Blood's website.

## Fast checking

Blood claims that it has blazing-fast checking after a function changes. It does this by:

1. If the body of a function changes, it checks the function itself and runs the dependent tests.
2. If the signature of a function changes, it rechecks all the directly dependent functions. A signature change means changing the inputs, output, `needs` or `fails`. `needs` are the explicit dependencies a function declares (like a dependency on `fs`). `fails` is the error type the function could fail with.

## Easy testability

Functions are explicit about what they `need`.

```Blood
fn add(a: u64, b: u64) -> u64 { a + b }

fn is_expired(deadline: u64) -> bool needs { std.sys.Clock } {
    std.sys.Clock.now().to_u64() > deadline
}

fn status(deadline: u64) -> str needs { std.sys.Clock } {
    if is_expired(deadline) { "expired" } else { "active" }
}
```

Here `add` has no needs, while `is_expired` and `status` both need access to `Clock`. Because this is explicit, tests can mock dependencies with ease:

```Blood
test "not expired yet" {
    provide { std.sys.Clock.Fixed } {
        assert status(100) == "active"
    }
}
```

## Memory safety

Languages like C#, JS and Python have a garbage collector. It runs alongside your program and frees up memory periodically. C and C++ make the developer free memory manually once an object is no longer needed. Rust and Blood _determine_ when to free memory during compilation, so no garbage collector is necessary. They do this via the ownership model: each object has exactly one owner, and the owner decides when that object's memory is freed. The object can be "borrowed" (so other functions can view it), "moved" (so ownership changes) or "cloned".

The danger is that a borrower can outlive the owner, leaving it pointing at an object that no longer exists.

In Rust, you sometimes have to be explicit about how long a borrow lasts (its lifetime):

```Rust
fn longer<'a>(x: &'a str, y: &'a str) -> &'a str
```

In Blood, you don't need to be explicit. The compiler infers it:

```Blood
fn longer(x: str, y: str) -> view str
```

## Safe concurrency

`race` and `all` clean up after themselves. In JavaScript, promises that don't settle (like the losers of a `race`, or the ones still pending when `all` fails) keep running and need special handling. In Blood, the language cleans up all the resources for those tasks too.

## Built-in generators

Blood includes generators in the language itself (and more can be added as a `plugin`).

```Blood
@derive(std.Json)
struct User { id: i64, name: str }
```

This automatically generates JSON support for `User`. In TypeScript, you'd write the serialization and parsing code by hand or pull in a library, but Blood provides it for free.

## Thoughts

Learning how languages work makes learning about Blood a more fascinating exercise. I'm looking forward to trying it out in my next project!
