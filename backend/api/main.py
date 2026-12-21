"""Application entrypoint for preview and health checks."""

from fastapi import FastAPI

from api.routes.contact import router as contact_router

app = FastAPI(title="Contact Inquiry API")
app.include_router(contact_router)


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    """Return a lightweight runtime health response."""
    return {"status": "ok"}

