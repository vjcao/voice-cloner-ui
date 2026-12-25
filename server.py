"""Extend MLX Audio's list endpoint, keeping its inference and shutdown logic."""

from fastapi import FastAPI
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from mlx_audio import server

from discovery import local_models

origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
server.setup_cors(server.app, origins)
app = FastAPI(lifespan=server.app_lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])


@app.get("/v1/models")
async def list_models():
    installed = await run_in_threadpool(local_models)
    loaded = await server.list_models()
    by_id = {item["id"]: item for item in installed}
    for item in loaded["data"]:
        by_id.setdefault(item["id"], item)
    return {"object": "list", "data": list(by_id.values())}


app.mount("/", server.app)
