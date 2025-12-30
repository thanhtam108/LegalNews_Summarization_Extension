from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
import torch
import uvicorn
import os

app = FastAPI(title="Vietnamese Legal Summarizer API")

# Allow Chrome extension
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class SummarizeRequest(BaseModel):
    text: str
    url: str = ""


MODEL_DIR = "models/model_vit5"

print("Loading ViT5 legal model...")

tokenizer = AutoTokenizer.from_pretrained(MODEL_DIR, use_fast=False)
model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_DIR)

device = "cuda" if torch.cuda.is_available() else "cpu"
model.to(device)
model.eval()

print("Model loaded on:", device)


def run_summarization(text: str):

    text = text.replace("\n", " ").strip()

    enc = tokenizer(
        text,
        truncation=True,
        max_length=512,
        return_tensors="pt"
    )

    input_ids = enc["input_ids"].to(device)
    attention_mask = enc["attention_mask"].to(device)

    with torch.no_grad():
        with torch.cuda.amp.autocast(dtype=torch.float16, enabled=(device == "cuda")):
            output_ids = model.generate(
                input_ids=input_ids,
                attention_mask=attention_mask,
                max_length=150,
                min_length=40,
                num_beams=4,
                no_repeat_ngram_size=3,
                length_penalty=1.0,
            )

    return tokenizer.decode(output_ids[0], skip_special_tokens=True)


@app.post("/summarize")
async def summarize(req: SummarizeRequest):
    try:
        if len(req.text) < 200:
            return {"summary": "Nội dung quá ngắn để tóm tắt."}

        summary = run_summarization(req.text[:4096])

        return {
            "summary": summary,
            "source_url": req.url,
            "text length": len(req.text)
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/")
def home():
    return {"message": "Vietnamese Legal Summarizer API is running!"}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
