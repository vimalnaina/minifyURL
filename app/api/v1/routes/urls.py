from fastapi import APIRouter

from app.db.repositories.urls import ShortUrlsRepository
from app.models.schemas.urls import UrlsRequest

router = APIRouter()


@router.get("/get_url/{query}")
async def getUrl(
    query: str
):
    short_url_repo = ShortUrlsRepository()
    data = await short_url_repo.get_url(query)
    return {"url": data}  


@router.post("/create_short_url")
async def create_short_url(
    request: UrlsRequest
):
    short_url_repo = ShortUrlsRepository()
    return await short_url_repo.create_short_url(request.long_url)
