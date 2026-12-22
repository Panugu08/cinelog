from fastapi import FastAPI

app = FastAPI(title="CineLog API")


@app.get("/")
def home():
    return {"message": "Welcome to CineLog!"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}