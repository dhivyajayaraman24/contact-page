"""Application entrypoint for preview and health checks."""

from fastapi import FastAPI

app = FastAPI(title="Contact Inquiry API")


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    """Return a lightweight runtime health response."""
    return {"status": "ok"}

