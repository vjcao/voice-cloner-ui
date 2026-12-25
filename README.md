# Voice Cloner

Local speech synthesis and reference-based cloning on Apple Silicon. The project serves a static interface from `web/` and uses MLX Audio for inference. The original package UI stays untouched.

## Start

Install mise and place a complete MLX Audio TTS model under `~/.omlx/models/`. The tested installation is `mlx-community/Breeze-TTS-2-mlx`, including its tokenizer and both weight shards. From the repository root, review `mise.toml` and run the following commands.

```sh
mise trust
mise install
uv sync --locked
mise run models
mise run start
```

Open [Voice Cloner](http://localhost:3000). The API listens on 127.0.0.1:8000. Stop both with Ctrl+C. To use the bundled MLX Audio Studio instead, stop Voice Cloner and run `mise run studio`. Studio retains its upstream model options and download behavior.

## Generate speech

1. Choose a local model. Click **Refresh** after installing more models.
2. For Breeze cloning, select a clear audio sample (WAV recommended) and enter its exact transcript. Leave both blank for speech without a reference.
3. Enter English or Mandarin text. Breeze infers the language from the text. Try “Welcome home” or “歡迎回家” with an optional direction such as “溫柔而開心”.
4. Adjust generation settings if needed, then select **Generate speech**. The first request loads the model. Play or download the WAV in the browser.

Only use voices with permission. The installed Breeze model card specifies research and non-commercial use. Review the model's LICENSE before use. Other TTS families may require different inputs or lack cloning support.

## Local discovery

`mise run models` scans without starting inference. To change the search root, set `OMLX_MODELS_DIR` before launching, for example `OMLX_MODELS_DIR=/Volumes/Models mise run start`.

`GET /v1/models` combines the on-disk inventory with MLX Audio's in-memory list. Upstream POST loads a model into the running process and does not persist a catalog. The dropdown uses only local entries. Each ID is an absolute directory path suitable for `POST /v1/audio/speech`. The scanner checks non-hidden directories for a config recognized as TTS by the installed MLX Audio registry and nonempty safetensors files. For indexed models it checks every listed shard. This does not verify weight integrity or auxiliary files.

The API runs with Hugging Face offline mode enabled. Missing assets may prevent generation. Model files are used in place. The separate oMLX service on port 11435 is independent and may consume additional memory if it also loads the model.

## Development and privacy

Run `mise run test` for discovery tests and `node --check web/app.js` for JavaScript syntax. Python dependencies are locked in `uv.lock`. The frontend needs no npm installation.

Keep the API on loopback. It exposes local paths and accepts local file inputs. The UI sends reference audio to the local API in memory. Save private files outside the repository or in ignored directories such as `recordings/`, `references/` and `outputs/`. Keep credentials in environment variables or ignored local files. Review `git status` before committing.
