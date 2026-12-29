"""FastAPI entry point for Compute Credit Lab."""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from schemas import AiProposalRequest, DealInput, DealResult, HealthResponse
from services.ai import is_ai_configured, propose_edits
from services.calculator import calculate_deal

load_dotenv()

app = FastAPI(
    title="Compute Credit Lab API",
    description="Deterministic GPU-backed loan and collateral scenario calculations.",
    version="0.1.0",
)

# In a single-origin Vercel deployment, browser calls go through same-origin rewrites.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Report service health and whether AI is configured, never the key itself."""
    return HealthResponse(status="ok", ai_configured=is_ai_configured())


@app.post("/api/calculate", response_model=DealResult)
def calculate(request: DealInput) -> DealResult:
    """Calculate repayment, borrower cash, and lender default recovery."""
    try:
        return calculate_deal(request)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/ai/propose")
async def ai_propose(request: AiProposalRequest) -> dict[str, object]:
    """Return allow-listed edits for a user to review before calculation."""
    try:
        return await propose_edits(request)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
