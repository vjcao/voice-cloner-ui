# Voice Cloner

Local speech synthesis and reusable Breeze TTS 2 voices on Apple Silicon. This repository includes a local fork of [MLX Audio](https://github.com/Blaizzy/mlx-audio) v0.6.13 under `mlx-audio/`. uv installs that directory in editable mode. Studio runs from the same checkout.

## Start

Install mise, review `mise.toml`, and run these commands at the repository root.

```sh
mise trust
mise install
uv sync --locked
mise run models
mise run start
```

Open [Studio](http://localhost:3000/text-to-speech). The first launch installs the locked npm dependencies. The API runs on 127.0.0.1:8000. Stop both servers with Ctrl+C. The **Classic Studio** link opens the original TTS page. Other Studio tools remain in the sidebar. Offline mode means tools that require uncached Hub assets may fail.

## Create and reuse a voice

1. Choose a local model. The tested model is `mlx-community/Breeze-TTS-2-mlx`.
2. Choose a clear recording you have permission to use. WAV is recommended. Enter exactly what the speaker said.
3. Enter a name and choose **Save voice**. For a one-off reference, skip saving. Leave the sample and transcript empty to synthesize without cloning.
4. With the voice selected, enter English or Mandarin text. Breeze infers language from the text. Try “Welcome home” or “歡迎回家” with a direction like “溫柔而開心”.
5. Adjust **Generation settings** if desired. Select **Generate speech** to listen or download a WAV.

Choose a saved voice on future visits. Profiles store a 24 kHz mono WAV and a transcript in a private directory under `~/.voice-cloner/voices/<uuid>/`. The upload limit for saving is 16 MiB. Set `VOICE_CLONER_HOME` to relocate this data. Files are unencrypted. **Delete profile** removes both files. Downloads are separate.

Breeze encodes the reference on first use. Each loaded Breeze model keeps the last file's tokens in memory until another reference replaces them or the model is unloaded. After restarting, the saved audio is encoded again automatically. No new model weights are trained. Other models can have different voice and language requirements.

The installed Breeze model card specifies research and non-commercial use. Review its LICENSE before use.

## Local discovery and API

Place complete models under `~/.omlx/models/` or set `OMLX_MODELS_DIR` before launching. Use **Refresh** after adding models. The scanner walks non-hidden directories, checks config types against the MLX Audio TTS registry and requires nonempty safetensors weights, including every indexed shard. It does not verify weight integrity or auxiliary files. Keep Breeze's audio tokenizer alongside its weights.

- `GET /v1/models` combines discovered models and the server's in-memory list. The dropdown uses local entries. Each ID is an absolute path. POST loads a model for the current process.
- `GET /v1/profiles` lists saved names and IDs. POST accepts multipart fields `name`, `audio` and `transcript`. DELETE uses `/v1/profiles/{id}`.
- `POST /v1/audio/speech` accepts `profile_id` in place of `ref_audio` and `ref_text`. Pass the model ID, `input`, and optionally `instruct` and sampling settings.

Keep the unauthenticated API on loopback. It exposes local paths and accepts local file inputs. The mise API task enables local extensions and Hugging Face offline mode. The oMLX service on port 11435 remains independent. Both services can consume memory if they load the same weights.

## Development

- `mise run test` runs discovery and profile tests using temporary files.
- Run `node_modules/.bin/tsc --noEmit` from `mlx-audio/mlx_audio/ui/` after installing UI dependencies.
- The fork is a Git subtree based on upstream tag `v0.6.13`. On a new clone, add the remote with `git remote add upstream https://github.com/Blaizzy/mlx-audio.git`. To update, review the target release, then run `git subtree pull --prefix=mlx-audio upstream <tag> --squash` on a branch. Check both lockfiles and retest before merging.
- Local changes live in `mlx_audio/local_models.py`, `voice_profiles.py`, `server.py`, the Breeze model and the Studio TTS page inside the subtree. Upstream licensing is in [mlx-audio/LICENSE](mlx-audio/LICENSE).
- Keep credentials, user recordings and generated audio outside Git. The imported upstream tree includes its own sample and test audio. Check staged files before committing.
