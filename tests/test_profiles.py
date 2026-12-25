import io
import os
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from mlx_audio.voice_profiles import router


class ProfileTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.enterContext(patch.dict(os.environ, VOICE_CLONER_HOME=temp.name))
        app = FastAPI()
        app.include_router(router)
        self.client = self.enterContext(TestClient(app))

    def save(self, audio):
        return self.client.post(
            "/v1/profiles",
            data={"name": "../sample", "transcript": "歡迎回家"},
            files={"audio": ("../../test.wav", audio)},
        )

    def test_save_and_remove(self):
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wav:
            wav.setparams((1, 2, 16000, 0, "NONE", ""))
            wav.writeframes(bytes(3200))
        response = self.save(buf.getvalue())
        self.assertEqual(response.status_code, 201)
        voice = response.json()
        directory = self.home / "voices" / voice["id"]
        self.assertEqual(directory.stat().st_mode & 0o777, 0o700)
        with wave.open(str(directory / "reference.wav")) as wav:
            self.assertEqual(wav.getframerate(), 24000)
        self.assertEqual(self.client.get("/v1/profiles").json(), [voice])
        route = "/v1/profiles/" + voice["id"]
        self.assertEqual(self.client.delete(route).status_code, 204)
        self.assertFalse(directory.exists())
        self.assertEqual(self.client.delete(route).status_code, 404)

    def test_invalid_sample(self):
        self.assertEqual(self.save(b"invalid").status_code, 400)
        self.assertEqual(self.client.get("/v1/profiles").json(), [])
