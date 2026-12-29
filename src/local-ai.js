/* The worker receives only a compact brief, never the CSV or the case notes. */
(function () {
  function inference() {
    let generator, streamer, choices;
    self.onmessage = async ({ data }) => {
      try {
        if (!generator) {
          const { env, pipeline, TextStreamer, LogitsProcessorList } =
            await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");
          env.allowLocalModels = false;
          env.backends.onnx.wasm.numThreads = 1;
          env.backends.onnx.wasm.proxy = false;
          generator = await pipeline(
            "text-generation",
            "onnx-community/Qwen2.5-0.5B-Instruct",
            {
              dtype: "q8",
              device: "wasm",
              progress_callback: (m) => {
                if (m.status === "progress" && m.file.endsWith(".onnx"))
                  postMessage({ percent: Math.floor(m.progress || 0) });
                if (m.status === "ready") postMessage({ percent: 100 });
              },
            },
          );
          // Constrained next-token classification keeps figures and citations grounded.
          const ids = ["A", "B", "C"].map(
            (c) =>
              generator.tokenizer.encode(c, { add_special_tokens: false })[0],
          );
          choices = new LogitsProcessorList();
          choices.push((_, scores) => {
            const keep = ids.map((i) => scores.data[i]);
            scores.data.fill(-Infinity);
            ids.forEach((id, i) => (scores.data[id] = keep[i]));
            return scores;
          });
          streamer = new TextStreamer(generator.tokenizer, {
            skip_prompt: true,
            skip_special_tokens: true,
            callback_function: (part) => postMessage({ part }),
          });
        }
        postMessage({ percent: 100 });
        const answer = await generator(data.messages, {
          ...(data.guided ? { logits_processor: choices } : { streamer }),
          max_new_tokens: data.guided ? 1 : 72,
          do_sample: false,
          return_full_text: false,
        });
        const text = answer[0].generated_text;
        postMessage({
          answer: typeof text === "string" ? text : text.at(-1).content,
        });
      } catch (e) {
        postMessage({ error: String(e.message).slice(0, 175) });
      }
    };
  }
  let worker,
    url,
    busy = false;
  function cancel() {
    worker?.terminate();
    worker = null;
    busy = false;
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function ask(input, cb) {
    if (busy) return false;
    try {
      if (!worker) {
        url = URL.createObjectURL(
          new Blob(["(" + inference.toString() + ")()"], {
            type: "text/javascript",
          }),
        );
        worker = new Worker(url, { type: "module" });
      }
      busy = true;
      worker.onmessage = ({ data }) => {
        if (data.error) cancel();
        else if (data.answer != null) busy = false;
        cb(data);
      };
      worker.onerror = (e) => {
        cancel();
        cb({ error: e.message || "Worker" });
      };
      worker.postMessage(input);
    } catch (e) {
      cancel();
      cb({ error: e.message });
    }
    return true;
  }
  window.TraceAI = { ask, cancel };
})();
