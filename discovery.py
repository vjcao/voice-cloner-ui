"""Find installed speech models without loading weights or contacting oMLX."""

import json
import os
from pathlib import Path

from mlx_audio.registry import classify_model, model_type_from_config


def has_weights(directory: Path) -> bool:
    index = directory / "model.safetensors.index.json"
    if index.is_file():
        manifest = json.loads(index.read_text(encoding="utf-8"))
        shards = set(manifest["weight_map"].values())
        return bool(shards) and all(
            isinstance(name, str)
            and Path(name).name == name
            and (directory / name).is_file()
            and (directory / name).stat().st_size
            for name in shards
        )
    return any(f.is_file() and f.stat().st_size for f in directory.glob("*.safetensors"))


def discover(root: Path) -> list[dict]:
    root = root.expanduser().resolve()
    models = []
    for directory, children, files in root.walk():
        children[:] = [name for name in children if not name.startswith(".")]
        if "config.json" not in files:
            continue
        try:
            config = directory / "config.json"
            data = json.loads(config.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                continue
            family = model_type_from_config(data)
            if not isinstance(family, str) or classify_model(family) != "tts":
                continue
            if not has_weights(directory):
                continue
            models.append({
                "id": str(directory),
                "name": str(directory.relative_to(root)) if directory != root else root.name,
                "object": "model",
                "owned_by": "local",
                "created": int(config.stat().st_mtime),
                "model_type": family,
            })
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            # A partial download or unreadable manifest shouldn't hide other models.
            continue
    return sorted(models, key=lambda model: model["name"].casefold())


def local_models():
    return discover(Path(os.getenv("OMLX_MODELS_DIR", "~/.omlx/models")))


if __name__ == "__main__":
    print(json.dumps(local_models(), indent=2, ensure_ascii=False))
