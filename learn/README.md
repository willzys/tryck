# Learn tryck by fixing code

Eight short exercises, from a first `attempt` to a full request handler. You need to know TypeScript; you do not need to know Rust or any other result library.

```sh
git clone https://github.com/willzys/tryck.git
cd tryck
bun install
bun run learn
```

`bun run learn` stops at the first exercise left to solve and shows what is wrong with it. Open that file, follow the comment at the top, and run the command again.

| Exercise | You learn to |
| --- | --- |
| [1. attempt](exercises/01-attempt.ts) | Catch only the error you expect |
| [2. errors](exercises/02-errors.ts) | Return a named error instead of `null` |
| [3. match](exercises/03-match.ts) | Let the compiler find the error you forgot |
| [4. gen](exercises/04-gen.ts) | Chain steps with `yield*` |
| [5. async](exercises/05-async.ts) | Avoid the two most common mistakes in async code |
| [6. translate](exercises/06-translate.ts) | Turn a library's error into your own |
| [7. recover and all](exercises/07-recover-and-all.ts) | Handle one error early and wait for several results |
| [8. handler](exercises/08-handler.ts) | Put it together in a request handler |

Each exercise has one possible answer in [`solutions/`](solutions). Yours can differ, as long as it passes.
