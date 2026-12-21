# Tidebyte benchmarks

Local work only. Native (Docker) grading is not measured here — it is
dominated by container startup and compile time, not by this code.

Reproduce:

```sh
npm run bench            # table
npm run bench -- --json  # machine-readable
```

Method: median of 5 repeats, each repeat averaging the stated iterations,
on the machine below. Re-run on your hardware before quoting numbers.

Measured 2026-12-21, Node v24.22.1, linux/x64 (shared cloud VM):

| Benchmark | Median | Min |
| --- | ---: | ---: |
| `gradeJavaScript`: 5 checks in QuickJS WASM (fresh runtime per call) | 12.76 ms/op | 7.96 ms/op |
| `simulateTrial`: all 3 sectors × 3 strategies | 0.031 ms/op | 0.015 ms/op |
| `progressAnalytics`: completed lab | 0.011 ms/op | 0.009 ms/op |
| `normalizeLab`: completed lab (incl. `structuredClone` in the loop) | 0.022 ms/op | 0.018 ms/op |
| `deepEqual`: nested result object | 0.004 ms/op | 0.004 ms/op |

Takeaway: a full five-check JavaScript grade costs ~13 ms locally, so the
guest grader feels instant; trial simulation and progress analytics are
effectively free at this game's scale.
