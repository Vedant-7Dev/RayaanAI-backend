from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from openai import OpenAI
import os
from dotenv import load_dotenv
import traceback

# Load environment variables
load_dotenv(dotenv_path="./.env")

# Initialize the Groq client (OpenAI-compatible API endpoint)
client = OpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1"
)

app = FastAPI()

# CORS settings
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Message(BaseModel):
    text: str

@app.post("/send")
async def send_message(msg: Message):
    try:
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",  # <-- updated model ID
            messages=[
                {"role": "system", "content": "You are a friendly support chatbot."},
                {"role": "user", "content": msg.text}
            ]
        )
        reply = response.choices[0].message.content
        return {"response": reply}

    except Exception as e:
        print("Full error:\n", traceback.format_exc())
        return {"response": f"⚠️ AI connection error: {str(e)}"}
