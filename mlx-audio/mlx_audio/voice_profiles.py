"""Private local Breeze references. Profiles are immutable and keyed by UUID."""

import json
import os
import shutil
import wave
from pathlib import Path
from uuid import UUID, uuid4

import miniaudio
from fastapi import APIRouter, Form, HTTPException, UploadFile

router = APIRouter(prefix="/v1/profiles")
LIMIT = 16 * 1024 * 1024


def root():
    return Path(os.getenv("VOICE_CLONER_HOME", "~/.voice-cloner")).expanduser() / "voices"


def read_profile(key: UUID):
    directory = root() / str(key)
    try:
        metadata = json.loads((directory / "profile.json").read_text())
        audio = directory / "reference.wav"
        if audio.is_file() and metadata["name"] and metadata["transcript"]:
            return metadata, audio
    except (OSError, ValueError, KeyError, TypeError):
        pass
    raise HTTPException(404, "Voice profile unavailable")


@router.get("")
def profiles():
    result = []
    for path in root().glob("*/profile.json"):
        try:
            key = UUID(path.parent.name)
            metadata, _ = read_profile(key)
            result.append({"id": str(key), "name": metadata["name"]})
        except (ValueError, HTTPException):
            continue
    return sorted(result, key=lambda item: item["name"].casefold())


@router.post("", status_code=201)
def save_profile(audio: UploadFile, name: str = Form(), transcript: str = Form()):
    name, transcript = name.strip(), transcript.strip()
    if not name or not transcript:
        raise HTTPException(400, "Provide a profile name and transcript")
    raw = audio.file.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise HTTPException(413, "Reference exceeds 16 MiB")
    try:
        decoded = miniaudio.decode(raw, nchannels=1, sample_rate=24000)
    except (miniaudio.DecodeError, ValueError, RuntimeError):
        raise HTTPException(400, "Cannot decode reference. Try WAV.")
    if not decoded.samples:
        raise HTTPException(400, "Empty reference")
    key = uuid4()
    directory = root() / str(key)
    directory.mkdir(mode=0o700, parents=True)
    try:
        with wave.open(str(directory / "reference.wav"), "wb") as output:
            output.setparams((1, 2, 24000, 0, "NONE", ""))
            output.writeframes(decoded.samples.tobytes())
        (directory / "profile.json").write_text(
            json.dumps({"name": name, "transcript": transcript}, ensure_ascii=False)
        )
    except Exception:
        shutil.rmtree(directory, ignore_errors=True)
        raise
    return {"id": str(key), "name": name}


@router.delete("/{key}", status_code=204)
def delete_profile(key: UUID):
    _, audio = read_profile(key)
    audio.unlink()
    (audio.parent / "profile.json").unlink()
    audio.parent.rmdir()
