const api = "http://127.0.0.1:8000/v1";
const el = id => document.getElementById(id);
const model = el("model");
const clip = el("clip");
const transcript = el("transcript");

async function refresh() {
  const previous = model.value;
  el("generate").disabled = el("refresh").disabled = true;
  el("info").textContent = "Scanning local models…";
  model.replaceChildren();
  try {
    const response = await fetch(api + "/models", {cache: "no-store"});
    if (!response.ok) throw new Error(response.statusText);
    const installed = (await response.json()).data.filter(item => item.owned_by === "local");
    for (const item of installed) model.add(new Option(item.name, item.id));
    if (installed.some(item => item.id === previous)) model.value = previous;
    el("info").textContent = installed.length
      ? "Loaded on first use · Cloning and direction depend on model support."
      : "No installed TTS models found. Check OMLX_MODELS_DIR and refresh.";
  } catch {
    el("info").textContent = "Cannot list models. Check the API on port 8000 and refresh.";
  } finally {
    el("refresh").disabled = false;
    el("generate").disabled = !model.value;
  }
}

function setAudio(player, source) {
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute("src");
  if (source) player.src = URL.createObjectURL(source);
  player.hidden = !source;
}

clip.onchange = () => {
  transcript.required = !!clip.files.length;
  setAudio(el("preview"), clip.files[0]);
};

function dataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

document.querySelector("form").onsubmit = async event => {
  event.preventDefault();
  const status = el("status");
  const input = el("speech").value.trim();
  const file = clip.files[0];
  const refText = transcript.value.trim();
  if (!input) return status.textContent = "Enter text to speak.";
  if (!!file !== !!refText) return status.textContent = "Provide both a sample and its transcript.";
  const body = {model: model.value, input, response_format: "wav",
    instruct: el("emotion").value.trim() || null};
  for (const field of document.querySelectorAll("input[type=number]")) {
    if (field.value) body[field.id] = field.valueAsNumber;
  }
  el("generate").disabled = el("refresh").disabled = true;
  el("result").hidden = true;
  status.textContent = "Generating speech…";
  try {
    if (file) {
      body.ref_audio = await dataURL(file);
      body.ref_text = refText;
    }
    const response = await fetch(api + "/audio/speech", {
      method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(typeof error.detail === "string" ? error.detail : "Generation failed. Check the API logs.");
    }
    setAudio(el("output"), await response.blob());
    el("save").href = el("output").src;
    el("result").hidden = false;
    status.textContent = "Speech ready";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    el("generate").disabled = el("refresh").disabled = false;
  }
};

el("refresh").onclick = refresh;
refresh();
