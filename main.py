from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
import whisper
import tempfile
import os
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MODEL_SIZE = "base"

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Loading Whisper {MODEL_SIZE} model...")
    try:
        app.state.whisper_model = whisper.load_model(MODEL_SIZE)
        logger.info("Whisper model loaded successfully!")
    except Exception as e:
        logger.error(f"Failed to load Whisper model: {e}")
        app.state.whisper_model = None
        raise

    yield

    logger.info("Shutting down...")
    if hasattr(app.state, 'whisper_model'):
        app.state.whisper_model = None
app = FastAPI(title="Voice to Text App", lifespan=lifespan)

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/", response_class=HTMLResponse)
async def read_root():
    with open("static/index.html", "r") as f:
        return f.read()


@app.post("/transcribe/")
async def transcribe_audio(file: UploadFile = File(...)):
    if not hasattr(app.state, 'whisper_model') or app.state.whisper_model is None:
        return {"status": "error", "text": "Model not loaded. Please try again."}
    try:
        if not file.content_type.startswith('audio/'):
            raise HTTPException(status_code=400, detail="File must be audio")

        with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name

        try:
            result = app.state.whisper_model.transcribe(temp_file_path)
            transcription = result["text"]

            logger.info(f"Transcription: {transcription}")

            return {
                "status": "success",
                "text": transcription,
                "language": result.get("language", "unknown")
            }

        finally:
            os.unlink(temp_file_path)

    except Exception as e:
        logger.error(f"Error in transcription: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Transcription error: {str(e)}")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)