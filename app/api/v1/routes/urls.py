from fastapi import APIRouter, HTTPException, status

from app.services.urls import check_valid_url

router = APIRouter()


@router.post("/shortUrl/{query}")
async def shortUrl(query: str):
    if not check_valid_url(query):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid url",
        )
    return {{"shortUrl": ""}, {"longUrl": {query}}}
