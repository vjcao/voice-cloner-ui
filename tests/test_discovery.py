import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from mlx_audio.local_models import discover


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()

    def model(self, name, family="breeze_tts"):
        path = self.root / name
        path.mkdir(parents=True)
        (path / "config.json").write_text(json.dumps({"model_type": family}))
        (path / "model.safetensors").write_bytes(b"fixture")
        return path

    def test_nested_models_use_absolute_ids(self):
        path = self.model("group/owner/Breeze")
        self.model("group/owner/Breeze/audio_tokenizer", "qwen3_tts_tokenizer_12hz")
        self.model("llm", "qwen3")
        self.model(".cache/model")
        self.model("second/Breeze", "qwen3_tts")
        results = discover(self.root)
        self.assertEqual([m["name"] for m in results], ["group/owner/Breeze", "second/Breeze"])
        self.assertEqual(results[0]["id"], str(path))

    def test_missing_and_invalid(self):
        self.assertEqual(discover(self.root / "missing"), [])
        (self.model("bad") / "config.json").write_text("{")
        (self.model("empty") / "model.safetensors").write_bytes(b"")
        self.model("invalid", [])
        self.assertEqual(discover(self.root), [])

    def test_refresh_requires_all_shards(self):
        path = self.model("download")
        (path / "model.safetensors.index.json").write_text(json.dumps({
            "weight_map": {"a": "model.safetensors", "b": "second.safetensors"}
        }))
        self.assertEqual(discover(self.root), [])
        (path / "second.safetensors").write_bytes(b"fixture")
        self.assertEqual(len(discover(self.root)), 1)
