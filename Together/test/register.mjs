import { registerHooks } from "node:module"

// Unit tests exercise the same game definitions as the phone. Styles are bundled in the app.
registerHooks({
  load(url, context, next) {
    if (url.endsWith(".css")) return { format: "module", source: "", shortCircuit: true }
    return next(url, context)
  },
})
