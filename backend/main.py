from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Optional
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime
import os
import requests

app = FastAPI()

# ===== CORS =====
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== MODELS =====

class DailyLog(BaseModel):
    date: str
    meal: str
    mood: int = Field(..., ge=1, le=5)
    sleep: float = Field(..., ge=0, le=24)
    energy: int = Field(..., ge=1, le=5)

class InsightRequest(BaseModel):
    logs: List[DailyLog]

class InsightResponse(BaseModel):
    insight: str
    tip: str

# ===== TEMP STORAGE =====
user_logs = {}

# ===== ROUTES =====

@app.post("/api/log")
def add_log(user_id: str = Query(...), log: DailyLog = None):
    if not log:
        raise HTTPException(status_code=400, detail="Log required")

    if user_id not in user_logs:
        user_logs[user_id] = []

    # Replace same date log
    user_logs[user_id] = [
        l for l in user_logs[user_id] if l.date != log.date
    ]

    user_logs[user_id].append(log)

    return {"message": "Log saved successfully"}


@app.get("/api/logs", response_model=List[DailyLog])
def get_logs(user_id: str, days: int = 7):
    logs = user_logs.get(user_id, [])

    sorted_logs = sorted(
        logs,
        key=lambda l: datetime.strptime(l.date, "%Y-%m-%d"),
        reverse=False
    )

    return sorted_logs[-days:]


# ===== GEMINI FUNCTION =====

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

def generate_insight(logs: List[DailyLog]):

    logs_text = "\n".join(
        [f"{l.date}: meal={l.meal}, mood={l.mood}, sleep={l.sleep}, energy={l.energy}" for l in logs]
    )

    prompt = f"""
You are a gut-brain health AI for Indian users.

Data:
{logs_text}

Find patterns between food, sleep, mood, energy.

Respond EXACTLY in this format:
Insight: ...
Tip: ...
"""

    # Fallback if no API
    if not GEMINI_API_KEY:
        return {
            "insight": "Your energy improves when sleep is above 7 hours and meals are lighter.",
            "tip": "Maintain consistent sleep and avoid heavy meals during weekdays."
        }

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key={GEMINI_API_KEY}"

    response = requests.post(
        url,
        json={"contents": [{"parts": [{"text": prompt}]}]}
    )

    try:
        text = response.json()["candidates"][0]["content"]["parts"][0]["text"]

        insight = text.split("Tip:")[0].replace("Insight:", "").strip()
        tip = text.split("Tip:")[1].strip()

        return {"insight": insight, "tip": tip}

    except:
        return {
            "insight": "Your mood and energy vary based on sleep and meal patterns.",
            "tip": "Try improving sleep consistency and balanced meals."
        }


@app.post("/api/insight", response_model=InsightResponse)
def get_insight(req: InsightRequest):

    if len(req.logs) < 1:
        raise HTTPException(status_code=400, detail="Need at least 1 log")

    result = generate_insight(req.logs)

    return result


@app.get("/")
def root():
    return {"status": "GutMind API running"}